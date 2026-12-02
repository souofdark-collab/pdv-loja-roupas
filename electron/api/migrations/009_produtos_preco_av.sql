-- 009_produtos_preco_av.sql
-- Preço "à vista" usado **exclusivamente** na impressão da etiqueta. Não
-- entra em cálculos de venda, faturamento, CPV, taxa de cartão, preço
-- sugerido — todos esses continuam baseados em `preco_venda` (relabelado
-- na UI como "Preço Cartão"). Default 0 mantém produtos legados intactos;
-- a etiqueta cai em fallback `preco_av || preco_venda` quando não preenchido.
ALTER TABLE produtos ADD COLUMN preco_av REAL DEFAULT 0;
