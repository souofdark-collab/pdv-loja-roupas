-- Migration 003: tabela de sessões para autenticação por token (Fase 2A).
-- Cada login bem-sucedido emite um token aleatório de 32 bytes (hex) e persiste
-- aqui em forma hashada (SHA-256). O middleware requireAuth resolve o token
-- recebido em Authorization: Bearer <token>.
--
-- Decisões:
--   • SHA-256 e não bcrypt: token já tem 256 bits de entropia (random), bcrypt
--     seria desperdício de CPU em cada request. SHA-256 protege contra leitura
--     casual do banco mas não contra brute-force — mas brute-force de 32 bytes
--     random é inviável.
--   • Expiração default de 12h é configurável (env PDV_SESSION_TTL_HOURS) mas
--     hardcoded por enquanto. Logout explícito também invalida.
--   • FK ON DELETE CASCADE: se o usuário for removido, sessões caem juntas.
--   • Índice em token_hash para lookup O(log n) por requisição.

CREATE TABLE IF NOT EXISTS sessoes (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  criado_em TEXT NOT NULL,
  expira_em TEXT NOT NULL,
  ip TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessoes_token_hash ON sessoes(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessoes_usuario ON sessoes(usuario_id);
CREATE INDEX IF NOT EXISTS idx_sessoes_expira ON sessoes(expira_em);
