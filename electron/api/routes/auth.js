const express = require('express');
const bcrypt = require('bcryptjs');
const { makeAuthMiddleware, extractBearerToken } = require('../auth-middleware');
const { checkLock, registerFailure, clearFailures } = require('../login-throttle');

// Mensagem genérica devolvida tanto para "usuário não existe" quanto para
// "senha errada" — fecha o vetor de enumeração de logins via diferença de
// resposta. O log interno preserva o motivo real para auditoria.
const GENERIC_ERROR = 'Usuário ou senha incorretos';

const lockMsg = (waitMs) =>
  `Muitas tentativas. Tente novamente em ${Math.ceil(waitMs / 60000)} minuto(s).`;

module.exports = (db) => {
  const router = express.Router();
  const { issueSession, revokeSession } = makeAuthMiddleware(db);

  router.post('/login', (req, res) => {
    const { login, senha } = req.body;

    const lock = checkLock(login);
    if (lock.locked) {
      return res.status(429).json({ error: lockMsg(lock.waitMs) });
    }

    const user = db.findOne('usuarios', { login, ativo: 1 });
    const logFailure = (motivo) => {
      registerFailure(login);
      db.insert('log_acoes', {
        usuario_id: user ? user.id : null,
        usuario_nome: user ? user.nome : (login || ''),
        acao: 'Login Falhou',
        detalhes: `Login: ${login || ''} | ${motivo}`,
        criado_em: new Date().toISOString()
      });
    };

    if (!user) {
      logFailure('Usuário não encontrado');
      return res.status(401).json({ error: GENERIC_ERROR });
    }
    if (!user.senha_hash || !bcrypt.compareSync(senha, user.senha_hash)) {
      logFailure('Senha incorreta');
      return res.status(401).json({ error: GENERIC_ERROR });
    }
    clearFailures(login);
    db.insert('log_acoes', {
      usuario_id: user.id,
      usuario_nome: user.nome,
      acao: 'Login',
      detalhes: `Cargo: ${user.cargo}`,
      criado_em: new Date().toISOString()
    });

    // Emite token de sessão (Fase 2A). Frontend persiste em localStorage e
    // injeta em Authorization header. Mantemos os campos do usuário no topo
    // do payload para compat com clientes que ainda lêem `res.cargo` direto.
    const ip = req.ip || (req.socket && req.socket.remoteAddress) || null;
    const { token, expira_em } = issueSession(user.id, ip);
    const { senha_hash, ...userWithoutPassword } = user;
    // senha_temporaria (Fase 3): se 1, frontend força modal de troca de senha
    // antes de liberar o app. Emitimos token igual — assim o usuário tem como
    // chamar /usuarios/me/trocar-senha sem outro fluxo de auth.
    res.json({
      ...userWithoutPassword,
      senha_temporaria: user.senha_temporaria === 1 ? 1 : 0,
      token,
      expira_em
    });
  });

  // Logout — invalida o token usado na requisição. Também aceita token no
  // body como fallback caso o frontend já tenha apagado o header (raro).
  router.post('/logout', (req, res) => {
    const token = extractBearerToken(req) || (req.body && req.body.token) || null;
    const ok = revokeSession(token);
    res.json({ success: !!ok });
  });

  // Verificação de credencial admin sem efeito colateral. Usado pelo PDV para
  // autorizar desconto acima do limite. Valida bcrypt e responde 200 sem
  // emitir token nem criar sessão. Frontend NÃO deve usar /login para isso —
  // /login emite token e cria sessão válida no banco.
  router.post('/auth/verify-admin', (req, res) => {
    const { login, senha } = req.body || {};
    if (typeof login !== 'string' || typeof senha !== 'string') {
      return res.status(400).json({ error: 'login e senha obrigatórios' });
    }
    // Mesmo lockout do /login. Esta rota é pública (AUTH_EXEMPT) e checa bcrypt
    // contra senha de admin/gerente — sem o gate seria brute-force livre.
    const lock = checkLock(login);
    if (lock.locked) {
      return res.status(429).json({ error: lockMsg(lock.waitMs) });
    }
    const u = db.findOne('usuarios', { login: login.trim(), ativo: 1 });
    if (!u || !u.senha_hash || !bcrypt.compareSync(senha, u.senha_hash)) {
      registerFailure(login);
      return res.status(401).json({ error: GENERIC_ERROR });
    }
    // Aceita admin OU gerente (gerente herda privilégio de "elevação" pra
    // autorizar desconto no PDV e cancelamento de venda em Vendas.jsx). Nome
    // da rota mantido por compat com consumers.
    if (u.cargo !== 'admin' && u.cargo !== 'gerente') {
      return res.status(403).json({ error: 'Usuário informado não é admin nem gerente' });
    }
    clearFailures(login);
    res.json({ ok: true, nome: u.nome, cargo: u.cargo });
  });

  return router;
};

// Exporta helpers internos só para testes — não é parte da API HTTP. O lockout
// vive agora em login-throttle.js (compartilhado com verify-admin/wipe/cancel).
module.exports._internals = require('../login-throttle');
module.exports.GENERIC_ERROR = GENERIC_ERROR;
