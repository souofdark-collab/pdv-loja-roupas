-- 014_vendas_frete.sql
-- Adiciona valor de frete cobrado na venda (entrega ao cliente). Soma no total
-- e entra na base de cálculo da taxa de cartão — alinhado com a prática real
-- (operadora cobra taxa sobre o valor cobrado, incluindo frete).
--
-- subtotal continua sendo só a soma dos itens (sem frete), pra não bagunçar
-- relatórios que cruzam venda_itens com vendas.subtotal.
-- total = subtotal − desconto + frete (calculado no POST /vendas).
ALTER TABLE vendas ADD COLUMN frete REAL NOT NULL DEFAULT 0;
