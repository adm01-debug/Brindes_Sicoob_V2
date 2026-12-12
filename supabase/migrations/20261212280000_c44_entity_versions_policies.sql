-- A c44 exige que nenhuma policy de public use auth.uid()/auth.role()/auth.jwt()
-- fora de subconsulta. A policy "Users can insert versions" da 20241231000001
-- ficou com auth.uid() cru: ela nunca apareceu no lote porque a migration esta
-- na main desde 2024 e nao entra em TARGETS, mas a guarda varre o catalogo
-- inteiro e abortava TODO lote de aplicacao ("Clausulas falhando: c44").
-- Sem esta correcao nenhuma migration nova consegue ser aplicada.

-- "Users can view versions" e USING (true): em PUBLIC a policy nao filtra nada
-- alem do grant da tabela, entao recebe o mesmo tratamento das outras tabelas
-- (TO authenticated) em vez de continuar visivel para anon.
DROP POLICY IF EXISTS "Users can view versions" ON public.entity_versions;
CREATE POLICY "Users can view versions"
  ON public.entity_versions
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can insert versions" ON public.entity_versions;
CREATE POLICY "Users can insert versions"
  ON public.entity_versions
  FOR INSERT TO authenticated
  WITH CHECK (
    changed_by = (SELECT auth.uid()) OR changed_by IS NULL
  );
