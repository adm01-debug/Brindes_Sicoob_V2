-- =====================================================
-- ADM-39: policies de industry_recommendations em subconsulta (c44)
-- =====================================================
-- Por que existe:
--   20261130130000_adm39_industry_recommendations.sql criou as policies de
--   escrita chamando auth.uid() direto:
--     USING (public.is_supervisor_or_above(auth.uid()))
--   O aplicador allowlisted valida, ao fim do lote, a clausula c44: nenhuma
--   policy de public pode chamar auth.*() fora de subconsulta. Sem isso todo
--   APLICAR era abortado inteiro, com rollback total do lote.
--   O arquivo original e imutavel apos o merge (scripts/check-migration-immutability.mjs),
--   entao a correcao vem como migration nova, no mesmo padrao da 20261125230000.
--
-- O que faz:
--   Recria as duas policies de escrita de 20261130130000 trocando
--   auth.uid() por (SELECT auth.uid()). O resultado da expressao e identico;
--   muda so a forma de avaliacao. Idempotente (DROP POLICY IF EXISTS + CREATE).
-- Sem controle transacional: o lote ja roda em transacao propria.

DROP POLICY IF EXISTS "industry_recs_escrita_admin" ON public.industry_recommendations;
CREATE POLICY "industry_recs_escrita_admin"
  ON public.industry_recommendations FOR ALL TO authenticated
  USING (public.is_supervisor_or_above((SELECT auth.uid())))
  WITH CHECK (public.is_supervisor_or_above((SELECT auth.uid())));

DROP POLICY IF EXISTS "industry_rec_prods_escrita_admin" ON public.industry_recommendation_products;
CREATE POLICY "industry_rec_prods_escrita_admin"
  ON public.industry_recommendation_products FOR ALL TO authenticated
  USING (public.is_supervisor_or_above((SELECT auth.uid())))
  WITH CHECK (public.is_supervisor_or_above((SELECT auth.uid())));
