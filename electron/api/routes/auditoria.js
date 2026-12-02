const express = require('express');
const { makeAuthMiddleware } = require('../auth-middleware');

module.exports = (db) => {
  const router = express.Router();
  const { requireAdmin } = makeAuthMiddleware(db);

  // Listagem de auditoria — apenas admin. Caixa/vendedor não enxerga histórico
  // de ações dos outros (e nem precisa).
  router.get('/auditoria', requireAdmin, (req, res) => {
    const { limit = 200 } = req.query;
    const logs = db.select('log_acoes')
      .sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em))
      .slice(0, Number(limit));
    res.json(logs);
  });

  // POST removido: era vetor de log injection — qualquer cliente podia
  // inserir entradas com `usuario_nome: "admin"` e poluir a cadeia hash com
  // ruído. Auditoria é gerada server-side a partir de ações reais (login,
  // venda, cancelamento, etc.). Se algum frontend tentar usar essa rota,
  // recebe 404 e os testes capturam.

  router.get('/auditoria/verificar', requireAdmin, (req, res) => {
    const result = db.verifyAuditChain();
    res.json(result);
  });

  return router;
};
