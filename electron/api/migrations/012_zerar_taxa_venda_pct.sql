-- 012_zerar_taxa_venda_pct.sql
-- Zera taxa_venda_pct de todos os produtos existentes. A taxa deixou de ser
-- usada nos cálculos (ControleCaixa: Estoque Total, Receita x Despesas,
-- Faturamento). Coluna preservada pra não quebrar migrations posteriores ou
-- código que ainda lê o campo; default da coluna continua 0 (migration 007).
-- Se o lojista preencher um valor no form de Produtos, o valor é salvo mas
-- não influencia mais nenhum cálculo.
UPDATE produtos SET taxa_venda_pct = 0;
