-- Desfazer de 20261226160000_validade_preco_escrita_supervisor.sql.
-- Copiado do rascunho do conferente; o rascunho devolveu o original (SIM).
\set ON_ERROR_STOP on
BEGIN;
-- RASCUNHO gerado por conferir-entrega.py a partir da estrutura real. Leia, complete o que estiver em FALTA e rode a conferencia de novo.
BEGIN;
DROP POLICY IF EXISTS "pfo_delete_supervisor" ON public.product_price_freshness_overrides;
DROP POLICY IF EXISTS "pfo_insert_supervisor" ON public.product_price_freshness_overrides;
DROP POLICY IF EXISTS "pfo_update_supervisor" ON public.product_price_freshness_overrides;
DROP POLICY IF EXISTS "Admins can delete freshness overrides" ON public."product_price_freshness_overrides";
CREATE POLICY "Admins can delete freshness overrides" ON public.product_price_freshness_overrides AS PERMISSIVE FOR DELETE TO authenticated USING (is_admin(( SELECT auth.uid() AS uid)));
DROP POLICY IF EXISTS "Admins can insert freshness overrides" ON public."product_price_freshness_overrides";
CREATE POLICY "Admins can insert freshness overrides" ON public.product_price_freshness_overrides AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_admin(( SELECT auth.uid() AS uid)));
DROP POLICY IF EXISTS "Admins can update freshness overrides" ON public."product_price_freshness_overrides";
CREATE POLICY "Admins can update freshness overrides" ON public.product_price_freshness_overrides AS PERMISSIVE FOR UPDATE TO authenticated USING (is_admin(( SELECT auth.uid() AS uid))) WITH CHECK (is_admin(( SELECT auth.uid() AS uid)));
COMMIT;
COMMIT;
