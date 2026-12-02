// Lockout em memória compartilhado por TODOS os pontos que checam senha via
// bcrypt: /login, /auth/verify-admin, /backup/wipe e o admin_credentials do
// cancelamento de venda. Antes o anti-brute-force vivia só no /login — os
// outros endpoints (verify-admin é até público) ficavam abertos a marteladas
// ilimitadas na senha de admin/gerente.
//
// Estado não persiste — restart do app zera. OK para o caso de uso (PDV local,
// baixíssimo throughput de login). A chave é o login em lowercase, então as
// tentativas erradas somam entre as vias: 5 erros no "admin" por qualquer
// endpoint travam todos por LOCK_DURATION_MS.

const LOCK_THRESHOLD = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000;

const failedAttempts = new Map();

// trim: o login é comparado com .trim() nas rotas; sem ele "admin " e "admin  "
// seriam chaves de bloqueio diferentes para o mesmo usuário.
const normalizeKey = (login) => String(login || '').trim().toLowerCase();

// Limpa entradas expiradas para evitar crescimento sem fim do Map quando
// alguém itera milhares de logins inexistentes. Custo amortizado O(1).
function purgeExpired(now = Date.now()) {
  for (const [key, rec] of failedAttempts) {
    if (now - rec.last > LOCK_DURATION_MS) failedAttempts.delete(key);
  }
}

// Retorna { locked, waitMs }. `waitMs` é quanto falta para liberar (0 se livre).
function checkLock(login, now = Date.now()) {
  purgeExpired(now);
  const rec = failedAttempts.get(normalizeKey(login));
  if (rec && rec.count >= LOCK_THRESHOLD && now - rec.last < LOCK_DURATION_MS) {
    return { locked: true, waitMs: LOCK_DURATION_MS - (now - rec.last) };
  }
  return { locked: false, waitMs: 0 };
}

function registerFailure(login, now = Date.now()) {
  const key = normalizeKey(login);
  const prev = failedAttempts.get(key) || { count: 0, last: 0 };
  failedAttempts.set(key, { count: prev.count + 1, last: now });
}

function clearFailures(login) {
  failedAttempts.delete(normalizeKey(login));
}

module.exports = {
  checkLock,
  registerFailure,
  clearFailures,
  purgeExpired,
  failedAttempts,
  LOCK_THRESHOLD,
  LOCK_DURATION_MS
};
