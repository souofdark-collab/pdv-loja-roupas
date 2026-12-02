-- 006_despesas_filha_recorrencia.sql
-- Filhas geradas pelo materializador antes do fix "filha herda recorrência"
-- ficaram com recorrencia='nenhuma', exibindo "Única" em vez de "Mensal" na
-- listagem. Aqui herdamos a recorrencia da matriz para essas filhas legadas.
-- Idempotente: só toca filhas com origem_id NOT NULL e recorrencia 'nenhuma'.
UPDATE despesas
SET recorrencia = (SELECT recorrencia FROM despesas m WHERE m.id = despesas.origem_id)
WHERE origem_id IS NOT NULL
  AND (recorrencia IS NULL OR recorrencia = 'nenhuma' OR recorrencia = '')
  AND EXISTS (
    SELECT 1 FROM despesas m
    WHERE m.id = despesas.origem_id
      AND m.recorrencia IS NOT NULL
      AND m.recorrencia <> 'nenhuma'
      AND m.recorrencia <> ''
  );
