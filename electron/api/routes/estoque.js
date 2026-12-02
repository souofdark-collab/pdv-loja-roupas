const express = require('express');
const { validate, EstoqueMovimentacaoSchema, EstoqueCreateSchema, EstoqueUpdateSchema } = require('../validation');
const { makeAuthMiddleware } = require('../auth-middleware');

module.exports = (db) => {
  const router = express.Router();
  const { requireOperador } = makeAuthMiddleware(db);

  router.get('/estoque', (req, res) => {
    const items = db.select('estoque');
    const produtos = db.select('produtos');
    const categorias = db.select('categorias');
    const result = items.map(e => {
      const p = produtos.find(pr => pr.id === e.produto_id);
      const bcProduto = p ? p.codigo_barras : '';
      // categoria_id pode vir como string em produtos legados; coage para number
      // antes do find pra alinhar com o tipo do `c.id` (INTEGER do SQLite).
      const pCatId = p ? (typeof p.categoria_id === 'string' ? Number(p.categoria_id) : p.categoria_id) : null;
      const cat = pCatId ? categorias.find(c => c.id === pCatId) : null;
      return {
        ...e,
        produto_nome: p ? p.nome : '',
        categoria_id: pCatId || null,
        categoria_nome: cat ? cat.nome : null,
        codigo_barras: e.codigo_barras || bcProduto,
        codigo_barras_produto: bcProduto
      };
    });
    res.json(result);
  });

  router.get('/estoque/baixo', (req, res) => {
    const items = db.select('estoque').filter(e => e.quantidade <= e.minimo);
    const produtos = db.select('produtos');
    const result = items.map(e => {
      const p = produtos.find(pr => pr.id === e.produto_id);
      return { ...e, produto_nome: p ? p.nome : '' };
    });
    res.json(result.sort((a, b) => a.quantidade - b.quantidade));
  });

  router.get('/estoque/produto/:produtoId', (req, res) => {
    const items = db.select('estoque').filter(e => e.produto_id === Number(req.params.produtoId));
    res.json(items.sort((a, b) => (a.tamanho || '').localeCompare(b.tamanho || '')));
  });

  router.post('/estoque', requireOperador, validate(EstoqueCreateSchema), (req, res) => {
    const { produto_id, tamanho, cor, quantidade, minimo, codigo_barras } = req.body;
    const existing = db.select('estoque').find(e =>
      e.produto_id === produto_id && e.tamanho === tamanho && e.cor === cor
    );
    if (existing) {
      db.update('estoque', existing.id, { quantidade: existing.quantidade + (quantidade || 0), minimo: minimo || 5 });
      res.json(db.findOne('estoque', { id: existing.id }));
    } else {
      // Cada variação precisa do PRÓPRIO código: sem ele a etiqueta sai com o
      // código do produto e o PDV baixa a primeira variação com saldo.
      let codigo = String(codigo_barras || '').trim();
      if (!codigo) {
        const usados = new Set([
          ...db.select('estoque').map(e => e.codigo_barras),
          ...db.select('produtos').map(p => p.codigo_barras)
        ].filter(Boolean));
        do {
          codigo = '789' + String(Date.now() + Math.floor(Math.random() * 99999)).slice(-10);
        } while (usados.has(codigo));
      }
      const result = db.insert('estoque', {
        produto_id, tamanho: tamanho || '', cor: cor || '',
        quantidade: quantidade || 0, minimo: minimo || 5,
        codigo_barras: codigo
      });
      res.json({ id: result.lastInsertRowid, ...req.body, codigo_barras: codigo });
    }
  });

  router.put('/estoque/:id', requireOperador, validate(EstoqueUpdateSchema), (req, res) => {
    const { quantidade, minimo, tamanho, cor, codigo_barras } = req.body;
    const update = {};
    if (quantidade !== undefined) update.quantidade = quantidade;
    if (minimo !== undefined) update.minimo = minimo;
    if (tamanho !== undefined) update.tamanho = tamanho;
    if (cor !== undefined) update.cor = cor;
    if (codigo_barras !== undefined) update.codigo_barras = codigo_barras;
    const id = Number(req.params.id);
    const atual = db.findOne('estoque', { id });
    if (!atual) return res.status(404).json({ error: 'Item de estoque não encontrado' });
    if (quantidade !== undefined && !Number.isInteger(Number(quantidade))) {
      return res.status(400).json({ error: 'Quantidade deve ser um número inteiro' });
    }
    // Mudança de quantidade pela edição vira movimentação de ajuste + log,
    // para o saldo sempre fechar com o histórico.
    const mudouQtd = quantidade !== undefined && Number(quantidade) !== Number(atual.quantidade);
    db.transaction(() => {
      db.update('estoque', id, update);
      if (mudouQtd) {
        const now = new Date().toISOString();
        const produto = db.findOne('produtos', { id: atual.produto_id });
        db.insert('estoque_movimentacoes', {
          estoque_id: id, tipo: 'ajuste', quantidade: Number(quantidade),
          motivo: `Edição do item (era ${atual.quantidade})`,
          usuario_id: req.user ? req.user.id : null, criado_em: now
        });
        db.insert('log_acoes', {
          usuario_id: req.user ? req.user.id : null,
          usuario_nome: req.user ? req.user.nome : 'Sistema',
          acao: 'Ajuste de Estoque',
          detalhes: `${produto ? produto.nome : `Estoque #${id}`} | ${atual.quantidade} → ${Number(quantidade)} | Edição do item`,
          criado_em: now
        });
      }
    })();
    res.json(db.findOne('estoque', { id }));
  });

  router.delete('/estoque/:id', requireOperador, (req, res) => {
    // Item que já foi vendido não pode sumir: o cancelamento da venda não
    // teria para onde devolver a peça, e o histórico de movimentações iria junto.
    if (db.select('venda_itens', { estoque_id: Number(req.params.id) }).length > 0) {
      return res.status(400).json({ error: 'Este item já tem vendas registradas e não pode ser excluído. Zere a quantidade em vez de excluir.' });
    }
    db.delete('estoque', req.params.id);
    res.json({ success: true });
  });

  router.post('/estoque/movimentacao', requireOperador, validate(EstoqueMovimentacaoSchema), (req, res) => {
    const { estoque_id, tipo, quantidade, motivo } = req.body;
    const usuario_id = (req.user && req.user.id) || req.body.usuario_id;

    // Fail-fast validation before opening transaction.
    const item = db.findOne('estoque', { id: estoque_id });
    if (!item) return res.status(404).json({ error: `Item de estoque #${estoque_id} não encontrado` });
    if (tipo === 'saida' && item.quantidade < quantidade) {
      return res.status(400).json({ error: `Estoque insuficiente. Disponível: ${item.quantidade}, Solicitado: ${quantidade}` });
    }
    if (tipo === 'ajuste' && Number(quantidade) < 0) {
      return res.status(400).json({ error: 'Ajuste não pode resultar em estoque negativo.' });
    }
    if (tipo === 'entrada' && Number(quantidade) <= 0) {
      return res.status(400).json({ error: 'Entrada deve ter quantidade positiva.' });
    }
    if (tipo === 'saida' && Number(quantidade) <= 0) {
      return res.status(400).json({ error: 'Saída deve ter quantidade positiva.' });
    }

    const produto = db.findOne('produtos', { id: item.produto_id });
    const now = new Date().toISOString();

    const commit = db.transaction(() => {
      const result = db.insert('estoque_movimentacoes', {
        estoque_id, tipo, quantidade, motivo: motivo || '',
        usuario_id: usuario_id || null, criado_em: now
      });

      let novaQtd;
      if (tipo === 'entrada') novaQtd = item.quantidade + quantidade;
      else if (tipo === 'saida') novaQtd = item.quantidade - quantidade;
      else novaQtd = Number(quantidade);
      db.update('estoque', estoque_id, { quantidade: novaQtd });

      db.insert('log_acoes', {
        usuario_id: usuario_id || null,
        usuario_nome: usuario_id ? (db.findOne('usuarios', { id: usuario_id }) || {}).nome || '' : 'Sistema',
        acao: tipo === 'entrada' ? 'Entrada de Estoque' : tipo === 'saida' ? 'Saída de Estoque' : 'Ajuste de Estoque',
        detalhes: `${produto ? produto.nome : `Estoque #${estoque_id}`} | Qtd: ${quantidade}${motivo ? ` | ${motivo}` : ''}`,
        criado_em: now
      });
      return result.lastInsertRowid;
    });

    const id = commit();
    res.json({ id, ...req.body });
  });

  router.get('/estoque/movimentacoes', (req, res) => {
    const { estoque_id, limit, offset } = req.query;
    let movs = db.select('estoque_movimentacoes');
    if (estoque_id) movs = movs.filter(m => m.estoque_id === Number(estoque_id));
    movs.sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));

    if (limit !== undefined) {
      const lim = Math.max(1, Math.min(Number(limit) || 100, 1000));
      const off = Math.max(0, Number(offset) || 0);
      return res.json({
        items: movs.slice(off, off + lim),
        total: movs.length,
        limit: lim,
        offset: off
      });
    }
    // Sem ?limit, mantém shape legado (array cru, cap 100 quando sem filtro).
    if (!estoque_id) movs = movs.slice(0, 100);
    res.json(movs);
  });

  return router;
};
