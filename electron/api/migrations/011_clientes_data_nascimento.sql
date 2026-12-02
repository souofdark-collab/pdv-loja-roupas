-- 011_clientes_data_nascimento.sql
-- Adiciona data de nascimento dos clientes pra alimentar o card de
-- aniversariantes do mês no Dashboard. Formato esperado: ISO 'YYYY-MM-DD'
-- (input type="date" do frontend já entrega assim). Default NULL preserva
-- clientes legados — só vão aparecer no card depois que o admin editar.
ALTER TABLE clientes ADD COLUMN data_nascimento TEXT;
