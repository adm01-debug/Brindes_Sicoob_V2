-- Desfazer de 20261226160000_validade_preco_escrita_supervisor.sql.
-- A migration so mexe em INSERT e UPDATE: a policy de DELETE nao e tocada em
-- nenhum sentido, entao a volta nao recria nem apaga policy de DELETE.
\set ON_ERROR_STOP on
BEGIN;
DROP POLICY IF EXISTS "pfo_insert_supervisor" ON public.product_price_freshness_overrides;
DROP POLICY IF EXISTS "pfo_update_supervisor" ON public.product_price_freshness_overrides;
DROP POLICY IF EXISTS "Admins can insert freshness overrides" ON public.product_price_freshness_overrides;
CREATE POLICY "Admins can insert freshness overrides" ON public.product_price_freshness_overrides AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_admin(( SELECT auth.uid() AS uid)));
DROP POLICY IF EXISTS "Admins can update freshness overrides" ON public.product_price_freshness_overrides;
CREATE POLICY "Admins can update freshness overrides" ON public.product_price_freshness_overrides AS PERMISSIVE FOR UPDATE TO authenticated USING (is_admin(( SELECT auth.uid() AS uid))) WITH CHECK (is_admin(( SELECT auth.uid() AS uid)));
COMMIT;
