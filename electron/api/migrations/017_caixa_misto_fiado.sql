-- Pagamento misto: cada parte de uma venda paga em mais de uma forma.
-- Vendas de forma única NÃO têm linhas aqui (vale vendas.forma_pagamento).
CREATE TABLE IF NOT EXISTS venda_pagamentos (
  id INTEGER PRIMARY KEY,
  venda_id INTEGER NOT NULL REFERENCES vendas(id) ON DELETE CASCADE,
  forma_pagamento TEXT NOT NULL,
  valor REAL NOT NULL,
  parcelas INTEGER,
  taxa_cartao_pct REAL DEFAULT 0,
  valor_taxa_cartao REAL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_venda_pagamentos_venda ON venda_pagamentos(venda_id);

-- Sangria (retirada) e suprimento (reforço) de dinheiro do caixa aberto.
CREATE TABLE IF NOT EXISTS caixa_movimentos (
  id INTEGER PRIMARY KEY,
  abertura_id INTEGER NOT NULL REFERENCES abertura_caixa(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,                    -- 'sangria' | 'suprimento'
  valor REAL NOT NULL,
  motivo TEXT,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_caixa_movimentos_abertura ON caixa_movimentos(abertura_id);

-- Conferência no fechamento: quanto o sistema esperava em dinheiro e a diferença
-- para o valor contado (valor_final já existia).
ALTER TABLE abertura_caixa ADD COLUMN valor_esperado REAL;
ALTER TABLE abertura_caixa ADD COLUMN diferenca REAL;

-- Fiado: limite de crédito por cliente (0 = sem limite) e vencimento da venda.
ALTER TABLE clientes ADD COLUMN limite_credito REAL DEFAULT 0;
ALTER TABLE vendas ADD COLUMN vencimento TEXT;
