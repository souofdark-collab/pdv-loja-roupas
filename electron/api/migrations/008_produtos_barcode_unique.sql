-- 008_produtos_barcode_unique.sql
-- Defesa de unicidade de barcode em SQL. Hoje a verificação está apenas em
-- JS (`barcodeConflict` em routes/produtos.js); se essa lógica falhar (race,
-- bug futuro, edição via DB direto), o banco rejeita.
--
-- Índice PARCIAL: só aplica a produtos ativos com barcode preenchido.
-- Permite reusar barcode de produto desativado ao recadastrar (cenário do
-- `barcodeConflict` que filtra `ativo: 1`). Também permite múltiplos produtos
-- com codigo_barras NULL ou string vazia (caso legado).
--
-- ATENÇÃO: se o banco já tiver duplicatas entre produtos ativos, a criação
-- do índice falha aqui. O migrator vai abortar a transação inteira e o app
-- recusa subir. Resolução: corrigir manualmente os duplicados antes de
-- aplicar a migration (rodar SELECT codigo_barras, COUNT(*) FROM produtos
-- WHERE ativo = 1 AND codigo_barras IS NOT NULL AND codigo_barras <> ''
-- GROUP BY codigo_barras HAVING COUNT(*) > 1).
CREATE UNIQUE INDEX IF NOT EXISTS idx_produtos_barcode_unique_ativo
ON produtos (codigo_barras)
WHERE ativo = 1 AND codigo_barras IS NOT NULL AND codigo_barras <> '';
