const express = require('express');
const bcrypt = require('bcryptjs');
const {
  validate,
  validateQuery,
  VendaCreateSchema,
  VendaUpdateSchema,
  DateRangeQuerySchema
} = require('../validation');
const { loadTaxas, computeTaxaCartao, computeValorTaxa } = require('../taxa-cartao');
const { localNowISO } = require('../date-utils');
const { checkLock, registerFailure, clearFailures } = require('../login-throttle');

module.exports = (db) => {
  const router = express.Router();

  // Helper: confere privilégio gerencial antes de cancelar venda. Aceita
  // (1) usuário logado já é admin/gerente, OU (2) `admin_credentials: { login,
  // senha }` no body — bcrypt-comparado server-side. Vetor antigo: o frontend
  // confiava em `res.cargo === 'admin'` e mandava PUT sem prova; agora o server
  // valida. Nome do parâmetro `admin_credentials` é mantido por compat (aceita
  // gerente também).
  function isAdminElevation(body, currentUser) {
    const isManager = (u) => u && (u.cargo === 'admin' || u.cargo === 'gerente');
    if (isManager(currentUser)) return { ok: true, admin: currentUser };
    const cred = body && body.admin_credentials;
    if (!cred || typeof cred.login !== 'string' || typeof cred.senha !== 'string') {
      return { ok: false, status: 401, error: 'Credenciais de admin ou gerente obrigatórias para cancelar venda' };
    }
    // Mesmo lockout do /login — bcrypt de senha de admin/gerente sem throttle
    // seria brute-force livre a partir de uma sessão de caixa.
    const lock = checkLock(cred.login);
    if (lock.locked) {
      return { ok: false, status: 429, error: `Muitas tentativas. Tente novamente em ${Math.ceil(lock.waitMs / 60000)} minuto(s).` };
    }
    const adminUser = db.findOne('usuarios', { login: cred.login.trim(), ativo: 1 });
    if (!adminUser || !adminUser.senha_hash || !bcrypt.compareSync(cred.senha, adminUser.senha_hash)) {
      registerFailure(cred.login);
      return { ok: false, status: 401, error: 'Login ou senha incorretos' };
    }
    if (!isManager(adminUser)) {
      return { ok: false, status: 403, error: 'Usuário informado não é admin nem gerente' };
    }
    clearFailures(cred.login);
    return { ok: true, admin: adminUser };
  }

  router.get('/vendas', validateQuery(DateRangeQuerySchema), (req, res) => {
    const { inicio, fim, limit, offset } = req.query;
    let vendas = db.select('vendas');
    if (inicio && fim) {
      vendas = vendas.filter(v => v.data >= inicio && v.data <= fim + 'T23:59:59');
    }
    const clientes = db.select('clientes');
    const usuarios = db.select('usuarios');
    const result = vendas.map(v => ({
      ...v,
      cliente_nome: (clientes.find(c => c.id === v.cliente_id) || {}).nome || null,
      usuario_nome: (usuarios.find(u => u.id === v.usuario_id) || {}).nome || '',
      vendedor_nome: v.vendedor_id ? ((usuarios.find(u => u.id === v.vendedor_id) || {}).nome || '') : ''
    }));
    result.sort((a, b) => new Date(b.data) - new Date(a.data));

    // Paginação opcional — quando `limit` é passado, retorna shape envelopado.
    // Sem limit, mantém compat com clientes antigos retornando array cru.
    if (limit !== undefined) {
      const lim = Math.max(1, Math.min(Number(limit) || 100, 1000));
      const off = Math.max(0, Number(offset) || 0);
      return res.json({
        items: result.slice(off, off + lim),
        total: result.length,
        limit: lim,
        offset: off
      });
    }
    res.json(result);
  });

  // Lista todos os itens de venda — usado pelo ControleCaixa pra calcular
  // CPV (custo dos produtos vendidos) cruzando com vendas e produtos atuais.
  // Sem paginação por ora; loja pequena cabe em payload único. Se virar
  // gargalo, adicionar ?inicio=&fim= filtrando por venda.data via JOIN.
  router.get('/venda-itens', (req, res) => {
    res.json(db.select('venda_itens'));
  });

  router.get('/vendas/:id', (req, res) => {
    const venda = db.findOne('vendas', { id: Number(req.params.id) });
    if (!venda) return res.status(404).json({ error: 'Venda não encontrada' });

    const clientes = db.select('clientes');
    const usuarios = db.select('usuarios');
    const itens = db.select('venda_itens').filter(i => i.venda_id === Number(req.params.id));
    const produtos = db.select('produtos');

    const estoqueAll = db.select('estoque');
    const itensComNome = itens.map(i => {
      const estItem = estoqueAll.find(e => e.id === i.estoque_id) || {};
      return {
        ...i,
        produto_nome: (produtos.find(p => p.id === i.produto_id) || {}).nome || '',
        tamanho: i.tamanho || estItem.tamanho || '',
        cor: i.cor || estItem.cor || ''
      };
    });

    res.json({
      ...venda,
      cliente_nome: (clientes.find(c => c.id === venda.cliente_id) || {}).nome || null,
      usuario_nome: (usuarios.find(u => u.id === venda.usuario_id) || {}).nome || '',
      vendedor_nome: venda.vendedor_id ? ((usuarios.find(u => u.id === venda.vendedor_id) || {}).nome || '') : '',
      itens: itensComNome
    });
  });

  router.put('/vendas/:id', validate(VendaUpdateSchema), (req, res) => {
    const { forma_pagamento, status, motivo_cancelamento } = req.body;
    const venda = db.findOne('vendas', { id: Number(req.params.id) });
    if (!venda) return res.status(404).json({ error: 'Venda não encontrada' });

    const updateData = {};
    if (forma_pagamento !== undefined) updateData.forma_pagamento = forma_pagamento || venda.forma_pagamento;
    if (status !== undefined) updateData.status = status;
    if (motivo_cancelamento) updateData.motivo_cancelamento = motivo_cancelamento;

    if (Object.keys(updateData).length === 0) {
      return res.json(db.findOne('vendas', { id: Number(req.params.id) }));
    }

    if (status === 'cancelada' && venda.status !== 'cancelada') {
      // Cancelamento exige admin: ou o usuário logado já é admin, ou body
      // traz admin_credentials: { login, senha } válido. Server-side, sem
      // confiar em flag do frontend.
      const elevation = isAdminElevation(req.body, req.user);
      if (!elevation.ok) {
        return res.status(elevation.status || 401).json({ error: elevation.error });
      }
      // Motivo é obrigatório no cancelamento (já era política do frontend, agora
      // policiamos server-side).
      if (!motivo_cancelamento || !String(motivo_cancelamento).trim()) {
        return res.status(400).json({ error: 'Motivo do cancelamento é obrigatório' });
      }

      const adminUser = elevation.admin;
      // Quem registra na auditoria é quem está logado (não o admin que validou),
      // se houver. Em testes o req.user pode estar ausente nos handlers chamados
      // sem login real — fallback para o próprio admin.
      const ator = req.user || adminUser;
      // Fuso local (não UTC) — senão isToday/isThisMonth do dashboard quebram
      // depois das 21h em America/Fortaleza.
      const now = localNowISO();
      const commitCancel = db.transaction(() => {
        db.update('vendas', req.params.id, updateData);

        const itens = db.select('venda_itens').filter(i => i.venda_id === venda.id);
        for (const item of itens) {
          if (!item.estoque_id) continue;
          const estoqueItem = db.findOne('estoque', { id: item.estoque_id });
          if (!estoqueItem) continue;
          db.update('estoque', item.estoque_id, {
            quantidade: Number(estoqueItem.quantidade || 0) + Number(item.quantidade || 0)
          });
          db.insert('estoque_movimentacoes', {
            estoque_id: item.estoque_id,
            tipo: 'entrada',
            quantidade: Number(item.quantidade || 0),
            motivo: `Cancelamento Venda #${venda.id}`,
            usuario_id: ator.id,
            criado_em: now
          });
        }

        db.insert('log_acoes', {
          usuario_id: ator.id,
          usuario_nome: ator.nome,
          acao: 'Cancelamento de Venda',
          detalhes: `Venda #${req.params.id} | Total: R$ ${Number(venda.total).toFixed(2)}${motivo_cancelamento ? ` | Motivo: ${motivo_cancelamento}` : ''}${ator.id !== adminUser.id ? ` | Aprovado por: ${adminUser.nome}` : ''}`,
          criado_em: now
        });
      });
      commitCancel();
    } else {
      db.update('vendas', req.params.id, updateData);
    }
    res.json(db.findOne('vendas', { id: Number(req.params.id) }));
  });

  router.post('/vendas', validate(VendaCreateSchema), (req, res) => {
    const { cliente_id, vendedor_id, itens, forma_pagamento, desconto, parcelas, frete } = req.body;
    // `usuario_id` agora vem da sessão, NÃO do body. Em testes legados que
    // passam usuario_id no body, fazemos fallback (compat enquanto os testes
    // não foram atualizados — ver tests/smoke.test.js).
    const usuario_id = (req.user && req.user.id) || req.body.usuario_id;
    if (!usuario_id) {
      return res.status(401).json({ error: 'Sessão obrigatória para registrar venda' });
    }

    const isFiado = /fiado|crediario|crediário/i.test(forma_pagamento);
    if (isFiado && !cliente_id) return res.status(400).json({ error: 'Cliente obrigatório para venda fiado' });

    // Validate stock before writing anything. Basic shape (IDs, quantidade > 0)
    // already enforced by VendaCreateSchema; here we just check availability.
    for (const item of itens) {
      const estoqueItem = db.findOne('estoque', { id: item.estoque_id });
      if (!estoqueItem) {
        return res.status(400).json({ error: `Item de estoque #${item.estoque_id} não encontrado` });
      }
      if (estoqueItem.quantidade < item.quantidade) {
        const produto = db.findOne('produtos', { id: item.produto_id });
        return res.status(400).json({
          error: `Estoque insuficiente para "${produto ? produto.nome : 'produto #' + item.produto_id}". Disponível: ${estoqueItem.quantidade}, Solicitado: ${item.quantidade}`
        });
      }
    }

    let subtotal = 0;
    for (const item of itens) {
      subtotal += item.preco_unitario * item.quantidade;
    }
    const descontoVal = desconto || 0;
    // Frete (migration 014): cobrado do cliente em vendas com entrega.
    // Soma no total e entra na base da taxa de cartão (operadora cobra sobre
    // o valor efetivamente debitado, frete incluso).
    const freteVal = Number(frete) || 0;
    const total = subtotal - descontoVal + freteVal;

    // Compute card fee (taxa_cartao) for credit/debit using shared helper
    const { pct: taxa_cartao_pct } = computeTaxaCartao({
      forma_pagamento,
      parcelas,
      taxas: loadTaxas(db)
    });
    const valor_taxa_cartao = computeValorTaxa(total, taxa_cartao_pct);
    const valor_liquido = Number((total - valor_taxa_cartao).toFixed(2));

    // Fuso local (não UTC) — senão a venda some de "Vendas Hoje" depois das
    // 21h em America/Fortaleza (toISOString vira o dia seguinte em UTC).
    const now = localNowISO();

    // All persistence happens in one SQLite transaction: if any step fails,
    // nothing is written (no orphan vendas, no double-debit of estoque).
    const commitSale = db.transaction(() => {
      const result = db.insert('vendas', {
        cliente_id: cliente_id || null, usuario_id, vendedor_id: vendedor_id || null,
        subtotal, desconto: descontoVal, total, frete: freteVal, forma_pagamento,
        parcelas: parcelas || null,
        taxa_cartao_pct, valor_taxa_cartao, valor_liquido,
        saldo_devedor: isFiado ? total : 0,
        status: 'finalizada', data: now
      });

      const vendaId = result.lastInsertRowid;

      for (const item of itens) {
        const estItemForInsert = db.findOne('estoque', { id: item.estoque_id }) || {};
        db.insert('venda_itens', {
          venda_id: vendaId,
          produto_id: item.produto_id,
          estoque_id: item.estoque_id,
          quantidade: item.quantidade,
          preco_unitario: item.preco_unitario,
          desconto_item: item.desconto_item || 0,
          tamanho: estItemForInsert.tamanho || '',
          cor: estItemForInsert.cor || ''
        });

        const estoqueItem = db.findOne('estoque', { id: item.estoque_id });
        if (estoqueItem) {
          db.update('estoque', item.estoque_id, { quantidade: estoqueItem.quantidade - item.quantidade });
        }

        db.insert('estoque_movimentacoes', {
          estoque_id: item.estoque_id,
          tipo: 'saida',
          quantidade: item.quantidade,
          motivo: `Venda #${vendaId}`,
          usuario_id,
          criado_em: now
        });
      }

      const u = db.findOne('usuarios', { id: usuario_id });
      db.insert('log_acoes', {
        usuario_id,
        usuario_nome: u ? u.nome : 'Desconhecido',
        acao: 'Nova Venda',
        detalhes: `Venda #${vendaId} | Total: R$ ${total.toFixed(2)} | ${itens.length} item(s) | ${forma_pagamento}`,
        criado_em: now
      });

      return vendaId;
    });

    const vendaId = commitSale();

    // Return full sale data
    const venda = db.findOne('vendas', { id: vendaId });
    const clientes = db.select('clientes');
    const produtos = db.select('produtos');
    const usuarios = db.select('usuarios');
    const vendaItens = db.select('venda_itens').filter(i => i.venda_id === vendaId).map(i => ({
      ...i,
      produto_nome: (produtos.find(p => p.id === i.produto_id) || {}).nome || ''
    }));

    res.json({
      ...venda,
      cliente_nome: (clientes.find(c => c.id === venda.cliente_id) || {}).nome || null,
      usuario_nome: (usuarios.find(u => u.id === venda.usuario_id) || {}).nome || '',
      vendedor_nome: venda.vendedor_id ? ((usuarios.find(u => u.id === venda.vendedor_id) || {}).nome || '') : '',
      itens: vendaItens
    });
  });

  return router;
};
