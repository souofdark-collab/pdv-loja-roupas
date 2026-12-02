-- 010_pis_cofins_default_01.sql
-- Padrão de PIS/COFINS CST mudou de '49' (Outras Operações) para '01'
-- (Operação Tributável com Alíquota Básica). Atualiza produtos legados que
-- estavam usando o default antigo, NULL ou string vazia. Produtos com valores
-- diferentes (overrides manuais) são preservados — se o usuário precisar
-- forçar todos, rodar UPDATE manualmente sem o WHERE.
--
-- Frontend e fallback NFC-e (build-payload.js) também passam a usar '01'.
UPDATE produtos
SET pis_cst = '01'
WHERE pis_cst IS NULL OR pis_cst = '' OR pis_cst = '49';

UPDATE produtos
SET cofins_cst = '01'
WHERE cofins_cst IS NULL OR cofins_cst = '' OR cofins_cst = '49';
