-- 013_formas_pagamento_link_elo.sql
-- Adiciona duas novas formas de pagamento por cartão de crédito (LINK e ELO),
-- cada uma com taxa configurada em chave própria de `configuracoes`
-- (taxas_link, taxas_elo). UI/PDV detecta pelo nome (regex /link/i, /elo/i)
-- em `electron/api/taxa-cartao.js`.
--
-- Reordenação: insere LINK/ELO entre Crédito (3) e PIX (4→6). schema_migrations
-- rastreia versão, então migration roda exatamente 1× — não precisa de UNIQUE,
-- mas o WHERE NOT EXISTS protege caso o admin tenha cadastrado o nome manualmente.
UPDATE formas_pagamento SET ordem = 6 WHERE nome = 'PIX';
UPDATE formas_pagamento SET ordem = 7 WHERE nome = 'Fiado';

INSERT INTO formas_pagamento (nome, ativa, ordem)
SELECT 'Crédito/LINK', 1, 4
WHERE NOT EXISTS (SELECT 1 FROM formas_pagamento WHERE nome = 'Crédito/LINK');

INSERT INTO formas_pagamento (nome, ativa, ordem)
SELECT 'Crédito/ELO', 1, 5
WHERE NOT EXISTS (SELECT 1 FROM formas_pagamento WHERE nome = 'Crédito/ELO');
