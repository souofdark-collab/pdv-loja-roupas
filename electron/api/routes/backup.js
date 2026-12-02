const express = require('express');
const bcrypt = require('bcryptjs');
const { makeAuthMiddleware } = require('../auth-middleware');
const { checkLock, registerFailure, clearFailures } = require('../login-throttle');
const { ALL_TABLES, hashPayload, buildBackupPayload } = require('../backup-data');

// Body parser local com limite alto, usado apenas no /backup/restore. O parser
// global em main.js é 1MB; backups reais podem chegar a dezenas de MB.
const restoreBodyParser = express.json({ limit: '50mb' });

// Wipe = "começar do zero". Limpa tudo de operação. `usuarios` é tratado
// separadamente (preserva apenas o admin principal). Não inclui `sessoes`
// porque sessões expiram naturalmente.
const WIPE_TABLES = [
  'clientes', 'categorias', 'produtos', 'estoque', 'estoque_movimentacoes',
  'vendas', 'venda_itens', 'promocoes', 'promocoes_regras',
  'despesas_categorias', 'despesas', 'formas_pagamento',
  'trocas', 'historico_precos', 'log_acoes', 'abertura_caixa',
  'fiado_pagamentos', 'notas_fiscais'
];


module.exports = (db) => {
  const router = express.Router();
  const { requireAdmin } = makeAuthMiddleware(db);

  // Export raw data from all tables (no computed fields). Admin-only — backup
  // contém senha_hash de todos os usuários e tokens fiscais.
  router.get('/backup/export', requireAdmin, (req, res) => {
    res.json(buildBackupPayload(db));
  });

  // Atomic full-restore. db.restoreAll() faz pragma OFF + transação única
  // (DELETE+INSERT em todas as tabelas) + pragma ON, então se algo falhar no
  // meio o rollback restaura o estado anterior do banco.
  //
  // Integrity é OBRIGATÓRIA: o GET /backup/export sempre inclui o campo desde
  // versão 2.1, então qualquer arquivo legítimo passa. Atacante que tentar
  // restaurar JSON forjado para se tornar admin precisaria gerar um hash
  // sha256 do payload — e o gate de admin auth (Fase 2B) fecha o vetor de vez.
  router.post('/backup/restore', requireAdmin, restoreBodyParser, (req, res) => {
    const { data, integrity } = req.body;
    if (!data || typeof data !== 'object') return res.status(400).json({ error: 'Dados inválidos.' });
    if (!integrity) {
      return res.status(400).json({
        error: 'Backup sem campo de integridade. Use um arquivo gerado pelo próprio app (versão 2.1+).'
      });
    }
    const expected = hashPayload(data);
    if (integrity !== expected) {
      return res.status(400).json({ error: 'Integridade do backup falhou. Arquivo corrompido ou modificado.' });
    }
    try {
      db.restoreAll(data, ALL_TABLES);
      res.json({ success: true, integrity_verified: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/backup/wipe', requireAdmin, (req, res) => {
    const { login, senha } = req.body;
    if (!login || !senha) return res.status(400).json({ error: 'Login e senha obrigatórios.' });

    const lock = checkLock(login);
    if (lock.locked) {
      return res.status(429).json({ error: `Muitas tentativas. Tente novamente em ${Math.ceil(lock.waitMs / 60000)} minuto(s).` });
    }

    const user = db.findOne('usuarios', { login: login.trim() });
    if (!user || !user.senha_hash || !bcrypt.compareSync(senha, user.senha_hash)) {
      registerFailure(login);
      return res.status(401).json({ error: 'Login ou senha incorretos.' });
    }
    clearFailures(login);

    // Only the original admin (lowest id among admins) can wipe
    const admins = db.select('usuarios').filter(u => u.cargo === 'admin').sort((a, b) => a.id - b.id);
    if (!admins.length || admins[0].id !== user.id) {
      return res.status(403).json({ error: 'Apenas o administrador principal pode realizar esta ação.' });
    }

    // Wipe all data tables
    for (const table of WIPE_TABLES) {
      db._data[table] = [];
    }

    // Keep only the original admin user
    db._data.usuarios = db._data.usuarios.filter(u => u.id === admins[0].id);

    res.json({ success: true });
  });

  return router;
};
