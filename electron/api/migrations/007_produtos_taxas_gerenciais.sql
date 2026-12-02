-- 007_produtos_taxas_gerenciais.sql
-- Campos gerenciais (não-fiscais) que ajudam o lojista a precificar com mais
-- precisão. Não influenciam venda — são metadata pra cálculo no frontend e
-- futuros relatórios de margem real.
--
-- taxa_import_pct: percentual sobre o custo, somado para formar o "custo total"
--                  (importação interestadual, antes virava prejuízo invisível).
-- taxa_venda_pct:  percentual sobre o preço de venda, descontado pra calcular
--                  o lucro líquido real.
-- frete:           valor absoluto em R$, somado ao custo total.
--
-- Default 0 mantém produtos legados intactos.
ALTER TABLE produtos ADD COLUMN taxa_import_pct REAL DEFAULT 0;
ALTER TABLE produtos ADD COLUMN taxa_venda_pct REAL DEFAULT 0;
ALTER TABLE produtos ADD COLUMN frete REAL DEFAULT 0;
