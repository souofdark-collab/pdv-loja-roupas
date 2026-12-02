const express = require('express');
const { validate, ProdutoCreateSchema, ProdutoUpdateSchema } = require('../validation');
const { makeAuthMiddleware } = require('../auth-middleware');

// Campos fiscais propagados em POST/PUT — Fase 1 NFC-e. Lista canônica para
// evitar dispersão entre rotas conforme a feature evolui.
const PRODUTO_FISCAL_KEYS = [
  'ncm', 'cest', 'cfop', 'origem_mercadoria',
  'csosn', 'unidade_comercial', 'pis_cst', 'cofins_cst'
];

// NCM padrão (vestuário) aplicado quando o produto não tem NCM preenchido.
// Backfill de produtos legados em migration 015.
const DEFAULT_NCM = '62111200';

// Campos gerenciais (migrations 007 e 009). Numéricos com default 0 quando
// ausentes no body (não confundir com fiscais que aceitam null).
// preco_av (009) é usado SÓ na etiqueta — handler propaga igual aos outros.
const PRODUTO_TAXAS_KEYS = ['taxa_import_pct', 'taxa_venda_pct', 'frete', 'preco_av'];

// Empty-string → null para colunas fiscais que vêm vazias do form quando
// o usuário não preencheu. Mantém defaults do schema para campos ausentes.
function pickFiscal(body) {
  const out = {};
  for (const key of PRODUTO_FISCAL_KEYS) {
    if (body[key] === undefined) continue;
    const v = body[key];
    // NCM vazio cai no default; demais fiscais vazios viram null.
    out[key] = (v === '' ? (key === 'ncm' ? DEFAULT_NCM : null) : v);
  }
  return out;
}

// Coerção pra colunas numéricas gerenciais. '' / null / undefined viram 0
// (default da coluna). Valores válidos viram Number.
function pickTaxas(body) {
  const out = {};
  for (const key of PRODUTO_TAXAS_KEYS) {
    if (body[key] === undefined) continue;
    const v = body[key];
    out[key] = (v === '' || v === null) ? 0 : Number(v) || 0;
  }
  return out;
}

module.exports = (db) => {
  const router = express.Router();
  const { requireOperador } = makeAuthMiddleware(db);

  router.get('/produtos', (req, res) => {
    const produtos = db.select('produtos', { ativo: 1 });
    const categorias = db.select('categorias');
    // Soma do estoque por produto — a tela de Produtos usa para esconder os esgotados.
    const estoquePorProduto = new Map();
    for (const e of db.select('estoque')) {
      estoquePorProduto.set(e.produto_id, (estoquePorProduto.get(e.produto_id) || 0) + (Number(e.quantidade) || 0));
    }
    const result = produtos.map(p => {
      const pCatId = typeof p.categoria_id === 'string' ? Number(p.categoria_id) : p.categoria_id;
      return {
        ...p,
        categoria_nome: (categorias.find(c => c.id === pCatId) || {}).nome || null,
        estoque_total: estoquePorProduto.get(p.id) || 0
      };
    });
    res.json(result.sort((a, b) => a.nome.localeCompare(b.nome)));
  });

  router.get('/produtos/buscar', (req, res) => {
    const { q } = req.query;
    const produtos = db.select('produtos', { ativo: 1 }).filter(p => {
      const extras = Array.isArray(p.codigos_barras_extras) ? p.codigos_barras_extras : [];
      return p.nome.toLowerCase().includes((q || '').toLowerCase()) ||
        (p.codigo_barras && p.codigo_barras.includes(q)) ||
        extras.some(bc => bc && bc.includes(q));
    });
    const categorias = db.select('categorias');
    const result = produtos.map(p => {
      const pCatId = typeof p.categoria_id === 'string' ? Number(p.categoria_id) : p.categoria_id;
      return { ...p, categoria_nome: (categorias.find(c => c.id === pCatId) || {}).nome || null };
    });
    res.json(result);
  });

  router.get('/produtos/:id', (req, res) => {
    const produto = db.findOne('produtos', { id: Number(req.params.id) });
    if (!produto) return res.status(404).json({ error: 'Produto não encontrado' });
    const pCatId = typeof produto.categoria_id === 'string' ? Number(produto.categoria_id) : produto.categoria_id;
    const cat = db.select('categorias').find(c => c.id === pCatId);
    res.json({ ...produto, categoria_nome: cat ? cat.nome : null });
  });

  // Helper: checks if a barcode is already used by another product
  const barcodeConflict = (barcode, excludeId = null) => {
    if (!barcode) return null;
    return db.select('produtos', { ativo: 1 }).find(p => {
      if (excludeId !== null && p.id === excludeId) return false;
      return p.codigo_barras === barcode;
    }) || null;
  };

  const genBarcode = () => `789${(Date.now() + Math.floor(Math.random() * 99999)).toString().slice(-10)}`;

  const genUniqueBarcode = (usados) => {
    for (let tentativa = 0; tentativa < 20; tentativa++) {
      const bc = genBarcode();
      if (!usados.has(bc) && !barcodeConflict(bc)) {
        usados.add(bc);
        return bc;
      }
    }
    return `789${Date.now()}${Math.floor(Math.random() * 1e6)}`.slice(0, 16);
  };

  router.post('/produtos', requireOperador, validate(ProdutoCreateSchema), (req, res) => {
    const { nome, descricao, preco_custo, preco_venda, codigo_barras, num_variacoes, variacoes, categoria_id } = req.body;
    // usuario_id deriva da sessão; cai pra body só em testes legados.
    const uid = (req.user && req.user.id) || req.body.usuario_id;
    // Frontend novo manda `variacoes` (array com tamanho/cor/qtd/mínimo/barcode
    // por linha). Caller legado manda só `num_variacoes` → criamos N entradas
    // de estoque vazias (compat com fluxo antigo + testes).
    const linhas = (variacoes && variacoes.length > 0)
      ? variacoes
      : Array.from({ length: num_variacoes }, () => ({ tamanho: '', cor: '', quantidade: 0, minimo: 5, codigo_barras: null }));
    const qtd = linhas.length;
    const now = new Date().toISOString();
    const fiscal = pickFiscal(req.body);
    // Produto novo sem NCM (campo ausente no body) também recebe o default.
    if (!fiscal.ncm) fiscal.ncm = DEFAULT_NCM;
    const taxas = pickTaxas(req.body);

    // Resolve barcode de cada linha:
    // 1. Se a linha trouxe codigo_barras manual, valida e usa.
    // 2. Senão, na primeira linha cai no `codigo_barras` do form (modelo).
    // 3. Demais geram automático via genUniqueBarcode (que já popula `usados`).
    // Conflitos viram 400 antes de abrir transação (fail fast, sem write parcial).
    const usados = new Set();
    const barcodes = [];
    for (let i = 0; i < qtd; i++) {
      const linhaBc = linhas[i].codigo_barras;
      const manual = linhaBc || (i === 0 && codigo_barras) || null;
      let bc;
      if (manual) {
        if (usados.has(manual)) return res.status(400).json({ error: `Código de barras "${manual}" repetido entre as variações` });
        const dup = barcodeConflict(manual);
        if (dup) return res.status(400).json({ error: `Código de barras "${manual}" já cadastrado no produto "${dup.nome}"` });
        usados.add(manual);
        bc = manual;
      } else {
        // genUniqueBarcode já checa conflito e adiciona em `usados`.
        bc = genUniqueBarcode(usados);
      }
      barcodes.push(bc);
    }

    // All inserts in one transaction: if any fails the whole batch rolls back.
    const commitBatch = db.transaction(() => {
      const ids = [];
      for (let i = 0; i < qtd; i++) {
        const bc = barcodes[i];
        const v = linhas[i];
        const result = db.insert('produtos', {
          nome, descricao: descricao || '',
          preco_custo: preco_custo || 0, preco_venda: preco_venda || 0,
          codigo_barras: bc, categoria_id: categoria_id || null,
          ativo: 1, criado_em: now,
          ...fiscal,
          ...taxas
        });
        const produtoId = result.lastInsertRowid;
        db.insert('estoque', {
          produto_id: produtoId,
          tamanho: v.tamanho || '',
          cor: v.cor || '',
          quantidade: Number(v.quantidade) || 0,
          minimo: Number.isFinite(Number(v.minimo)) ? Number(v.minimo) : 5,
          codigo_barras: bc
        });
        ids.push(produtoId);
      }
      if (uid) {
        db.insert('log_acoes', {
          usuario_id: uid,
          usuario_nome: (db.findOne('usuarios', { id: uid }) || {}).nome || '',
          acao: 'Produto Cadastrado',
          detalhes: `${nome} | R$ ${preco_venda} | ${qtd} unidade(s)`,
          criado_em: now
        });
      }
      return ids;
    });

    const created = commitBatch();
    res.json({ ids: created, count: qtd, nome });
  });

  router.put('/produtos/:id', requireOperador, validate(ProdutoUpdateSchema), (req, res) => {
    const { nome, descricao, preco_custo, preco_venda, codigo_barras, categoria_id, ativo } = req.body;
    const usuario_id = (req.user && req.user.id) || req.body.usuario_id;
    if (codigo_barras) {
      const dup = barcodeConflict(codigo_barras, Number(req.params.id));
      if (dup) return res.status(400).json({ error: `Código de barras já cadastrado no produto "${dup.nome}"` });
    }
    const atual = db.findOne('produtos', { id: Number(req.params.id) });
    if (!atual) return res.status(404).json({ error: 'Produto não encontrado' });

    const novoPrecoCusto = preco_custo !== undefined ? preco_custo : atual.preco_custo;
    const novoPrecoVenda = preco_venda !== undefined ? preco_venda : atual.preco_venda;
    if (Number(novoPrecoCusto) !== Number(atual.preco_custo) || Number(novoPrecoVenda) !== Number(atual.preco_venda)) {
      db.insert('historico_precos', {
        produto_id: Number(req.params.id),
        produto_nome: atual.nome,
        preco_custo_anterior: atual.preco_custo,
        preco_venda_anterior: atual.preco_venda,
        preco_custo_novo: novoPrecoCusto,
        preco_venda_novo: novoPrecoVenda,
        usuario_id: usuario_id || null,
        criado_em: new Date().toISOString()
      });
      if (usuario_id) {
        db.insert('log_acoes', {
          usuario_id,
          usuario_nome: (db.findOne('usuarios', { id: usuario_id }) || {}).nome || '',
          acao: 'Alteração de Preço',
          detalhes: `${atual.nome}: R$ ${atual.preco_venda} → R$ ${novoPrecoVenda}`,
          criado_em: new Date().toISOString()
        });
      }
    }
    const updateData = {};
    for (const key of ['nome', 'descricao', 'preco_custo', 'preco_venda', 'codigo_barras', 'categoria_id']) {
      if (req.body[key] !== undefined) updateData[key] = req.body[key];
    }
    if (ativo !== undefined) updateData.ativo = typeof ativo === 'boolean' ? (ativo ? 1 : 0) : ativo;
    Object.assign(updateData, pickFiscal(req.body));
    Object.assign(updateData, pickTaxas(req.body));
    db.update('produtos', req.params.id, updateData);
    res.json(db.findOne('produtos', { id: Number(req.params.id) }));
  });

  router.delete('/produtos/:id', requireOperador, (req, res) => {
    const p = db.findOne('produtos', { id: Number(req.params.id) });
    db.update('produtos', req.params.id, { ativo: 0 });
    const uid = (req.user && req.user.id) || req.body?.usuario_id;
    if (p) {
      db.insert('log_acoes', {
        usuario_id: uid || null,
        usuario_nome: uid ? (db.findOne('usuarios', { id: uid }) || {}).nome || '' : 'Sistema',
        acao: 'Produto Desativado',
        detalhes: p.nome,
        criado_em: new Date().toISOString()
      });
    }
    res.json({ success: true });
  });

  router.get('/produtos/:id/historico-precos', (req, res) => {
    const historico = db.select('historico_precos')
      .filter(h => h.produto_id === Number(req.params.id))
      .sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));
    res.json(historico);
  });

  return router;
};
