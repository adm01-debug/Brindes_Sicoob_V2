-- PLB-09: a tabela de referencia de frete passa a ser editavel em
-- Administracao > Usuarios > Configuracoes do Sistema. Sem a linha semeada o
-- editor faz upsert e grava; o seed garante o valor inicial da referencia SP
-- Capital para que a primeira leitura nunca dependa de escrita do cliente.
INSERT INTO public.system_settings (key, value, description)
SELECT
  'freight_table',
  '{"sedex":[{"maxKg":1,"price":22.5},{"maxKg":5,"price":35},{"maxKg":10,"price":55},{"maxKg":30,"price":95},{"maxKg":null,"price":150}],"pac":[{"maxKg":1,"price":15},{"maxKg":5,"price":22},{"maxKg":10,"price":35},{"maxKg":30,"price":60},{"maxKg":null,"price":95}],"transportadora":[{"maxKg":5,"price":18},{"maxKg":10,"price":28},{"maxKg":30,"price":45},{"maxKg":100,"price":80},{"maxKg":null,"price":120}]}'::jsonb,
  'Tabela de referencia de frete por peso (PLB-09)'
WHERE NOT EXISTS (
  SELECT 1 FROM public.system_settings s WHERE s.key = 'freight_table'
);
