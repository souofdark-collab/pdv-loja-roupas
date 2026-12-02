-- A rota PUT /trocas/:id sempre tentou gravar `concluida_em`, mas a coluna nunca
-- existiu (o db.update descarta colunas desconhecidas em silêncio). Sem ela o
-- fechamento de caixa nunca enxergava devoluções (total_devolucoes sempre 0).
ALTER TABLE trocas ADD COLUMN concluida_em TEXT;

-- Trocas/devoluções concluídas antes desta migration: usa a data de criação
-- como melhor aproximação da data de conclusão.
UPDATE trocas SET concluida_em = criado_em WHERE status = 'concluida' AND concluida_em IS NULL;
