-- A escrita em product_price_freshness_overrides exigia has_role(..., 'admin'), mas a
-- tela /admin/validade-precos e o editor do produto abrem para supervisor ou acima
-- (#1029/#1236). Para supervisor e dev o "Remover" apagava zero linhas sem erro.
-- Alinha as policies ao helper semantico (dev, supervisor, admin, manager).
--
-- Down:
--   DROP POLICY IF EXISTS "pfo_insert_supervisor" ON public.product_price_freshness_overrides;
--   DROP POLICY IF EXISTS "pfo_update_supervisor" ON public.product_price_freshness_overrides;
--   DROP POLICY IF EXISTS "pfo_delete_supervisor" ON public.product_price_freshness_overrides;
--   e recriar as duas policies "Admins can insert/update ..." da 20260424110636.

DROP POLICY IF EXISTS "Admins can insert freshness overrides" ON public.product_price_freshness_overrides;
DROP POLICY IF EXISTS "Admins can update freshness overrides" ON public.product_price_freshness_overrides;
DROP POLICY IF EXISTS "Admins can delete freshness overrides" ON public.product_price_freshness_overrides;

DROP POLICY IF EXISTS "pfo_insert_supervisor" ON public.product_price_freshness_overrides;
CREATE POLICY "pfo_insert_supervisor"
  ON public.product_price_freshness_overrides
  FOR INSERT TO authenticated
  WITH CHECK (public.is_supervisor_or_above((SELECT auth.uid())));

DROP POLICY IF EXISTS "pfo_update_supervisor" ON public.product_price_freshness_overrides;
CREATE POLICY "pfo_update_supervisor"
  ON public.product_price_freshness_overrides
  FOR UPDATE TO authenticated
  USING (public.is_supervisor_or_above((SELECT auth.uid())))
  WITH CHECK (public.is_supervisor_or_above((SELECT auth.uid())));


DROP POLICY IF EXISTS "pfo_delete_supervisor" ON public.product_price_freshness_overrides;
CREATE POLICY "pfo_delete_supervisor"
  ON public.product_price_freshness_overrides
  FOR DELETE TO authenticated
  USING (public.is_supervisor_or_above((SELECT auth.uid())));
