const express = require('express');
const { validate, CaixaAberturaSchema, CaixaFechamentoSchema } = require('../validation');

module.exports = (db) => {
  const router = express.Router();

  // Abertura atual (sem fechamento)
  router.get('/caixa/atual', (req, res) => {
    const aberturas = db.select('abertura_caixa').filter(a => !a.fechado_em);
    const atual = aberturas.sort((a, b) => new Date(b.aberto_em) - new Date(a.aberto_em))[0] || null;
    if (atual) {
      const u = db.findOne('usuarios', { id: atual.usuario_id });
      res.json({ ...atual, usuario_nome: u ? u.nome : '' });
    } else {
      res.json(null);
    }
  });

  // Histórico de aberturas
  router.get('/caixa/historico', (req, res) => {
    const usuarios = db.select('usuarios');
    const historico = db.select('abertura_caixa')
      .map(a => ({ ...a, usuario_nome: (usuarios.find(u => u.id === a.usuario_id) || {}).nome || '' }))
      .sort((a, b) => new Date(b.aberto_em) - new Date(a.aberto_em))
      .slice(0, 50);
    res.json(historico);
  });

  // Abrir caixa
  router.post('/caixa/abertura', validate(CaixaAberturaSchema), (req, res) => {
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

  // Fechar caixa
  router.put('/caixa/fechamento/:id', validate(CaixaFechamentoSchema), (req, res) => {
    const { observacao } = req.body;
    const usuario_id = (req.user && req.user.id) || req.body.usuario_id;
    const now = new Date().toISOString();
    const commit = db.transaction(() => {
      db.update('abertura_caixa', req.params.id, {
        fechado_em: now,
        observacao: observacao || ''
      });
      db.insert('log_acoes', {
        usuario_id: usuario_id || null,
        usuario_nome: usuario_id ? (db.findOne('usuarios', { id: usuario_id }) || {}).nome || '' : 'Sistema',
        acao: 'Fechamento de Caixa',
        detalhes: observacao || `Caixa #${req.params.id}`,
        criado_em: now
      });
    });
    commit();
    res.json({ success: true });
  });

  return router;
};
