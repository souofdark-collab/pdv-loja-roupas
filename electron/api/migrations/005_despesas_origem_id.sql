-- 005_despesas_origem_id.sql
-- Permite distinguir despesa "matriz" (origem_id IS NULL) de ocorrência gerada
-- por recorrência. ON DELETE SET NULL preserva ocorrências passadas como
-- histórico contábil mesmo se o usuário excluir a matriz.
ALTER TABLE despesas ADD COLUMN origem_id INTEGER
  REFERENCES despesas(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_despesas_origem ON despesas(origem_id);
