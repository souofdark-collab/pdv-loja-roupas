-- Migration 004: força troca da senha do admin no primeiro login (Fase 3).
-- Coluna `senha_temporaria` marca usuário cuja senha precisa ser trocada antes
-- de continuar. Login retorna a flag e o frontend bloqueia o app até trocar.
--
-- Default 0 — usuários existentes não são afetados. O seed do admin em
-- db.init() marca como 1 quando o admin é criado pela primeira vez.

ALTER TABLE usuarios ADD COLUMN senha_temporaria INTEGER DEFAULT 0;
