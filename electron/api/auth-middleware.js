// Middleware de autenticação por token (Fase 2A — infraestrutura).
//
// O fluxo de auth do app passou a ser:
//   1. POST /api/login devolve { user, token, expira_em }.
//   2. Cliente persiste token em localStorage.pdv_token.
//   3. preload.js injeta `Authorization: Bearer <token>` em toda chamada.
//   4. requireAuth lê o header, hasheia o token (SHA-256), busca em `sessoes`,
//      valida expiração e popula `req.user` com a linha de `usuarios`.
//   5. requireAdmin (após requireAuth) confere `req.user.cargo === 'admin'`.
//
// Token = 32 bytes random hex (64 chars). Persistido no banco como SHA-256
// para não vazar credenciais válidas em backups ou se alguém ler `pdv.sqlite`.
// Lookup é índice em `token_hash`, então O(log n) por requisição.
//
// Sessão expira em SESSION_TTL_HOURS (default 12). Logout explícito apaga a
// sessão. Tokens expirados são limpos lazy quando encontrados.

const crypto = require('crypto');

const SESSION_TTL_HOURS = Number(process.env.PDV_SESSION_TTL_HOURS) || 12;
const SESSION_TTL_MS = SESSION_TTL_HOURS * 60 * 60 * 1000;

// Gera token random + retorna { token (cleartext), token_hash, expira_em }.
function createToken() {
  const token = crypto.randomBytes(32).toString('hex');
  const token_hash = crypto.createHash('sha256').update(token).digest('hex');
  const expira_em = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  return { token, token_hash, expira_em };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// Lê header Authorization no formato "Bearer <token>". Retorna o token em
// cleartext ou null. Aceita case-insensitive em "Bearer".
function extractBearerToken(req) {
  const h = req.headers && req.headers.authorization;
  if (typeof h !== 'string') return null;
  const m = h.match(/^Bearer\s+(\S+)$/i);
  return m ? m[1] : null;
}

// Factory que recebe o `db` e devolve { requireAuth, requireAdmin, issueSession,
// revokeSession, revokeAllForUser }.
function makeAuthMiddleware(db) {
  function issueSession(usuario_id, ip = null) {
    const { token, token_hash, expira_em } = createToken();
    db.insert('sessoes', {
      usuario_id,
      token_hash,
      criado_em: new Date().toISOString(),
      expira_em,
      ip
    });
    return { token, expira_em };
  }

  // Apaga uma sessão específica (logout). Idempotente — não erra se token já
  // não existe (race condition entre múltiplas abas, etc.).
  function revokeSession(token) {
    if (!token) return false;
    const token_hash = hashToken(token);
    const sess = db.findOne('sessoes', { token_hash });
    if (!sess) return false;
    db.delete('sessoes', sess.id);
    return true;
  }

  // Útil para "deslogar todas as sessões deste usuário" quando senha muda.
  function revokeAllForUser(usuario_id) {
    const all = db.select('sessoes', { usuario_id });
    for (const s of all) db.delete('sessoes', s.id);
    return all.length;
  }

  function requireAuth(req, res, next) {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Autenticação obrigatória' });
    }
    const token_hash = hashToken(token);
    const sess = db.findOne('sessoes', { token_hash });
    if (!sess) {
      return res.status(401).json({ error: 'Sessão inválida' });
    }
    if (new Date(sess.expira_em).getTime() < Date.now()) {
      // Expirada — limpa e responde 401. Cliente cai pra tela de login.
      try { db.delete('sessoes', sess.id); } catch {}
      return res.status(401).json({ error: 'Sessão expirada' });
    }
    const user = db.findOne('usuarios', { id: sess.usuario_id });
    if (!user || user.ativo !== 1) {
      return res.status(401).json({ error: 'Usuário inativo' });
    }
    // Anexa user (sem senha_hash) e token info para handlers usarem.
    const { senha_hash, ...safe } = user;
    req.user = safe;
    req.session = sess;
    next();
  }

  function requireAdmin(req, res, next) {
    if (!req.user) {
      // Defesa em profundidade — se alguém esquecer de encadear requireAuth.
      return res.status(401).json({ error: 'Autenticação obrigatória' });
    }
    if (req.user.cargo !== 'admin') {
      return res.status(403).json({ error: 'Permissão de administrador necessária' });
    }
    next();
  }

  // Gerente herda permissões de admin EXCETO acesso a Configurações/Backup/
  // Auditoria e operações sobre o usuário admin (essas continuam exigindo
  // requireAdmin estrito). Use requireManager nas rotas que aceitam ambos.
  function requireManager(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Autenticação obrigatória' });
    }
    if (req.user.cargo !== 'admin' && req.user.cargo !== 'gerente') {
      return res.status(403).json({ error: 'Permissão de gerente ou administrador necessária' });
    }
    next();
  }

  // Escrita de catálogo/estoque (produtos, estoque, categorias). Admin/gerente/
  // caixa podem escrever; vendedor tem acesso SOMENTE LEITURA (vê preços e
  // quantidade para consulta, mas não cria/edita/exclui/movimenta). Allowlist
  // explícita: cargo novo no futuro entra como negado por padrão.
  function requireOperador(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Autenticação obrigatória' });
    }
    if (!['admin', 'gerente', 'caixa'].includes(req.user.cargo)) {
      return res.status(403).json({ error: 'Vendedor tem acesso somente leitura a este recurso' });
    }
    next();
  }

  return {
    requireAuth,
    requireAdmin,
    requireManager,
    requireOperador,
    issueSession,
    revokeSession,
    revokeAllForUser
  };
}

module.exports = {
  makeAuthMiddleware,
  createToken,
  hashToken,
  extractBearerToken,
  SESSION_TTL_HOURS,
  SESSION_TTL_MS
};
