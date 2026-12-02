const express = require('express');
const { validate, CaixaAberturaSchema, CaixaFechamentoSchema, CaixaMovimentoSchema } = require('../validation');
const { makeAuthMiddleware } = require('../auth-middleware');
const { isDinheiro, pagamentosDaVenda, indexarPagamentos } = require('../pagamentos-util');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

module.exports = (db) => {
  const router = express.Router();
  // Mesmos cargos do menu Financeiro › Caixa.
  const { requireOperador } = makeAuthMiddleware(db);

  const caixaAberto = () =>
    db.select('abertura_caixa')
      .filter(a => !a.fechado_em)
      .sort((a, b) => new Date(b.aberto_em) - new Date(a.aberto_em))[0] || null;

  // Movimento do caixa entre a abertura e o fechamento (ou agora): vendas por
  // forma, dinheiro recebido, sangrias/suprimentos e o dinheiro que deveria
  // estar na gaveta. `aberto_em` é UTC ISO e `vendas.data` é hora local sem
  // sufixo — new Date() interpreta os dois corretamente, então comparamos
  // instantes, não strings.
  function resumoDoCaixa(caixa) {
    // vendas.data nao guarda milissegundos: arredonda a abertura para o segundo,
    // senao uma venda feita no mesmo segundo da abertura ficaria de fora.
    const inicio = Math.floor(new Date(caixa.aberto_em).getTime() / 1000) * 1000;
    const fim = caixa.fechado_em ? new Date(caixa.fechado_em).getTime() : Date.now();
    const noPeriodo = (iso) => {
      const t = new Date(iso).getTime();
      return t >= inicio && t <= fim;
    };

    const vendas = db.select('vendas').filter(v => v.status === 'finalizada' && v.data && noPeriodo(v.data));
    const pagPorVenda = indexarPagamentos(db);
    const porForma = new Map();
    let dinheiroVendas = 0;
    for (const v of vendas) {
      for (const p of pagamentosDaVenda(db, v, pagPorVenda)) {
        const atual = porForma.get(p.forma_pagamento) || { forma_pagamento: p.forma_pagamento, qtd: 0, valor: 0 };
        atual.qtd += 1;
        atual.valor += p.valor;
        porForma.set(p.forma_pagamento, atual);
        if (isDinheiro(p.forma_pagamento)) dinheiroVendas += p.valor;
      }
    }
    // Fiado recebido em dinheiro também entra na gaveta.
    const dinheiroFiado = db.select('fiado_pagamentos')
      .filter(p => p.criado_em && noPeriodo(p.criado_em) && isDinheiro(p.forma_pagamento))
      .reduce((s, p) => s + (Number(p.valor) || 0), 0);

    const movimentos = db.select('caixa_movimentos', { abertura_id: caixa.id })
      .sort((a, b) => new Date(a.criado_em) - new Date(b.criado_em));
    const usuarios = db.select('usuarios');
    const suprimentos = movimentos.filter(m => m.tipo === 'suprimento').reduce((s, m) => s + Number(m.valor), 0);
    const sangrias = movimentos.filter(m => m.tipo === 'sangria').reduce((s, m) => s + Number(m.valor), 0);
    const valorInicial = Number(caixa.valor_inicial) || 0;

    return {
      qtd_vendas: vendas.length,
      total_vendas: round2(vendas.reduce((s, v) => s + (Number(v.total) || 0), 0)),
      por_forma: [...porForma.values()].map(f => ({ ...f, valor: round2(f.valor) })).sort((a, b) => b.valor - a.valor),
      valor_inicial: round2(valorInicial),
      dinheiro_vendas: round2(dinheiroVendas),
      dinheiro_fiado: round2(dinheiroFiado),
      suprimentos: round2(suprimentos),
      sangrias: round2(sangrias),
      dinheiro_esperado: round2(valorInicial + dinheiroVendas + dinheiroFiado + suprimentos - sangrias),
      movimentos: movimentos.map(m => ({ ...m, usuario_nome: (usuarios.find(u => u.id === m.usuario_id) || {}).nome || '' }))
    };
  }

  // Caixa aberto no momento (ou null), com o resumo do movimento.
  router.get('/caixa/atual', (req, res) => {
    const atual = caixaAberto();
    if (!atual) return res.json(null);
    const u = db.findOne('usuarios', { id: atual.usuario_id });
    res.json({ ...atual, usuario_nome: u ? u.nome : '', resumo: resumoDoCaixa(atual) });
  });

  // Histórico de aberturas
  router.get('/caixa/historico', requireOperador, (req, res) => {
    const usuarios = db.select('usuarios');
    const historico = db.select('abertura_caixa')
      .map(a => ({ ...a, usuario_nome: (usuarios.find(u => u.id === a.usuario_id) || {}).nome || '' }))
      .sort((a, b) => new Date(b.aberto_em) - new Date(a.aberto_em))
      .slice(0, 50);
    res.json(historico);
  });

  // Abrir caixa
  router.post('/caixa/abertura', requireOperador, validate(CaixaAberturaSchema), (req, res) => {
    const { valor_inicial, observacao } = req.body;
    const usuario_id = (req.user && req.user.id) || req.body.usuario_id;
    if (!usuario_id) return res.status(401).json({ error: 'Sessão obrigatória' });
    const now = new Date().toISOString();
    const userName = (db.findOne('usuarios', { id: usuario_id }) || {}).nome || '';

    const abertasPrev = db.select('abertura_caixa').filter(a => !a.fechado_em);

    const commit = db.transaction(() => {
      // Auto-close any still-open caixa and audit each closure.
      for (const a of abertasPrev) {
        db.update('abertura_caixa', a.id, {
          fechado_em: now,
          observacao: (a.observacao ? a.observacao + ' | ' : '') + 'Fechado automaticamente (nova abertura)'
        });
        db.insert('log_acoes', {
          usuario_id,
          usuario_nome: userName,
          acao: 'Fechamento Automático de Caixa',
          detalhes: `Caixa #${a.id} fechado automaticamente ao abrir novo`,
          criado_em: now
        });
      }

      const result = db.insert('abertura_caixa', {
        usuario_id,
        valor_inicial: valor_inicial || 0,
        aberto_em: now,
        fechado_em: null,
        observacao: observacao || ''
      });
      db.insert('log_acoes', {
        usuario_id,
        usuario_nome: userName,
        acao: 'Abertura de Caixa',
        detalhes: `Valor inicial: R$ ${Number(valor_inicial || 0).toFixed(2)}`,
        criado_em: now
      });
      return result.lastInsertRowid;
    });

    const id = commit();
    res.json({ id });
  });

  // Sangria (retirada) ou suprimento (reforço) no caixa aberto.
  router.post('/caixa/movimento', requireOperador, validate(CaixaMovimentoSchema), (req, res) => {
    const { tipo, motivo } = req.body;
    const valor = round2(req.body.valor);
    const caixa = caixaAberto();
    if (!caixa) return res.status(400).json({ error: 'Não há caixa aberto' });
    if (tipo === 'sangria') {
      const esperado = resumoDoCaixa(caixa).dinheiro_esperado;
      if (valor > esperado + 0.001) {
        return res.status(400).json({ error: `Sangria maior que o dinheiro em caixa (R$ ${esperado.toFixed(2)})` });
      }
    }
    const now = new Date().toISOString();
    const id = db.transaction(() => {
      const r = db.insert('caixa_movimentos', {
        abertura_id: caixa.id, tipo, valor, motivo: motivo || '',
        usuario_id: req.user ? req.user.id : null, criado_em: now
      });
      db.insert('log_acoes', {
        usuario_id: req.user ? req.user.id : null,
        usuario_nome: req.user ? req.user.nome : 'Sistema',
        acao: tipo === 'sangria' ? 'Sangria de Caixa' : 'Suprimento de Caixa',
        detalhes: `Caixa #${caixa.id} | R$ ${valor.toFixed(2)}${motivo ? ` | ${motivo}` : ''}`,
        criado_em: now
      });
      return r.lastInsertRowid;
    })();
    res.json({ id, resumo: resumoDoCaixa(caixa) });
  });

  // Fechar caixa, com conferência: `valor_final` é o dinheiro contado na gaveta.
  router.put('/caixa/fechamento/:id', requireOperador, validate(CaixaFechamentoSchema), (req, res) => {
    const { observacao, valor_final } = req.body;
    const usuario_id = (req.user && req.user.id) || req.body.usuario_id;
    const caixa = db.findOne('abertura_caixa', { id: Number(req.params.id) });
    if (!caixa) return res.status(404).json({ error: 'Caixa não encontrado' });
    if (caixa.fechado_em) return res.status(400).json({ error: 'Este caixa já está fechado' });

    const now = new Date().toISOString();
    const esperado = resumoDoCaixa(caixa).dinheiro_esperado;
    const contado = valor_final === undefined || valor_final === null ? null : round2(valor_final);
    const diferenca = contado === null ? null : round2(contado - esperado);
    const commit = db.transaction(() => {
      db.update('abertura_caixa', caixa.id, {
        fechado_em: now,
        observacao: observacao || caixa.observacao || '',
        valor_final: contado,
        valor_esperado: esperado,
        diferenca
      });
      db.insert('log_acoes', {
        usuario_id: usuario_id || null,
        usuario_nome: usuario_id ? (db.findOne('usuarios', { id: usuario_id }) || {}).nome || '' : 'Sistema',
        acao: 'Fechamento de Caixa',
        detalhes: `Caixa #${caixa.id} | Esperado: R$ ${esperado.toFixed(2)}`
          + (contado === null ? '' : ` | Contado: R$ ${contado.toFixed(2)} | Diferença: R$ ${diferenca.toFixed(2)}`)
          + (observacao ? ` | ${observacao}` : ''),
        criado_em: now
      });
    });
    commit();
    res.json({ success: true, valor_esperado: esperado, valor_final: contado, diferenca });
  });

  return router;
};
