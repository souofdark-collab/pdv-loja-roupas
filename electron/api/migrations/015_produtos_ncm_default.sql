-- 015_produtos_ncm_default.sql
-- Preenche NCM padrão (62111200 — vestuário) em todos os produtos que estão
-- sem NCM (NULL ou vazio). A partir daqui, produtos novos/editados sem NCM
-- também recebem esse default no handler (routes/produtos.js). NCM é exigido
-- pela validação de NFC-e (8 dígitos); sem isso a emissão bloqueia o item.
UPDATE produtos SET ncm = '62111200' WHERE ncm IS NULL OR ncm = '';
