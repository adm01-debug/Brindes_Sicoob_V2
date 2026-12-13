-- PLB-09: a tabela de referencia de frete e configurada pela administracao em
-- system_settings (`freight_table`). A RLS de system_settings e supervisor-only
-- desde 20260923110000, entao o cooperado que monta o kit lia a tabela fixa do
-- codigo e a configuracao salva valia apenas para quem a editou - duas verdades
-- sobre o mesmo preco. A chave `freight_table` nao contem dado pessoal nem
-- segredo: libera a leitura SO dessa linha, mantendo o resto supervisor-only.
DROP POLICY IF EXISTS system_settings_freight_table_read ON public.system_settings;
CREATE POLICY system_settings_freight_table_read
  ON public.system_settings
  FOR SELECT TO authenticated
  USING (key = 'freight_table');
