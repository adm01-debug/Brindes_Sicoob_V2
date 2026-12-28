-- DB-29 (onda 2): as demais policies que consultavam `user_roles` direto.
--
-- A primeira migration do DB-29 corrigiu `telemetry_events`. Varrendo o baseline
-- com o mesmo criterio -- subconsulta em `public.user_roles` dentro do corpo da
-- policy, em vez de helper -- sobraram estas onze. O defeito e o mesmo, medido
-- num Postgres descartavel com roles, enum `app_role` e RLS reais:
--
--   ERROR: permission denied for table user_roles
--
-- Nao era "acesso negado": era erro em runtime em toda leitura/escrita dessas
-- tabelas por `authenticated`. `public.user_roles` nao tem GRANT no baseline e
-- subconsulta de policy roda com os privilegios de quem consulta.
--
-- As listas de papel escritas a mao se reduzem a tres expressoes sobre helpers
-- `SECURITY DEFINER` que ja existem (`is_admin`, `has_role`) mais um helper
-- novo (`is_admin_strict`, para o par admin+dev):
--
--   admin, dev, supervisor            -> public.is_admin(uid)
--   admin, dev, supervisor, manager   -> public.is_admin(uid) OR has_role(uid,'manager')
--   admin, dev                        -> public.is_admin_strict(uid)
--
-- O conjunto efetivo de quem passa NAO muda. Medido antes/depois: antes
-- `permission denied`; depois dev=t admin=t supervisor=t manager=t vendedor=f
-- gestor_compras=f. O que muda e que a consulta para de estourar e a regra fica
-- num lugar so.
--
-- Reversao: recriar cada policy com as subconsultas literais, como estao no
-- `supabase/schema-baseline.sql` anterior a esta migration.

CREATE OR REPLACE FUNCTION public.is_admin_strict(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.user_roles ur
     WHERE ur.user_id = _user_id
       AND ur.role IN ('admin'::public.app_role, 'dev'::public.app_role)
  )
$$;

COMMENT ON FUNCTION public.is_admin_strict(uuid) IS
  'DB-29: papel admin ou dev. Diferente de public.is_admin, que tambem libera supervisor.';

REVOKE ALL ON FUNCTION public.is_admin_strict(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin_strict(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS admin_manage_access_security_settings ON public.access_security_settings;
CREATE POLICY admin_manage_access_security_settings
  ON public.access_security_settings
  FOR ALL
  TO authenticated
  USING (public.is_admin_strict((SELECT auth.uid())))
  WITH CHECK (public.is_admin_strict((SELECT auth.uid())));

DROP POLICY IF EXISTS sicoob_approval_delegations_read_participants ON public.sicoob_approval_delegations;
CREATE POLICY sicoob_approval_delegations_read_participants
  ON public.sicoob_approval_delegations
  FOR SELECT
  TO authenticated
  USING (public.is_admin((SELECT auth.uid())) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role));

DROP POLICY IF EXISTS sicoob_brand_competences_read ON public.sicoob_brand_competences;
CREATE POLICY sicoob_brand_competences_read
  ON public.sicoob_brand_competences
  FOR SELECT
  TO authenticated
  USING (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS sicoob_merged_22fc7a23606ab25d_select ON public.pa_singularidades;
CREATE POLICY sicoob_merged_22fc7a23606ab25d_select
  ON public.pa_singularidades
  FOR SELECT
  USING (public.is_admin((SELECT auth.uid())) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role));

DROP POLICY IF EXISTS sicoob_merged_3dcad04a9e968c17_delete ON public.pontos_atendimento;
CREATE POLICY sicoob_merged_3dcad04a9e968c17_delete
  ON public.pontos_atendimento
  FOR DELETE
  USING (public.is_admin_strict((SELECT auth.uid())));

DROP POLICY IF EXISTS sicoob_merged_553eb25fa5255f57_update ON public.pontos_atendimento;
CREATE POLICY sicoob_merged_553eb25fa5255f57_update
  ON public.pontos_atendimento
  FOR UPDATE
  USING (public.is_admin_strict((SELECT auth.uid())))
  WITH CHECK (public.is_admin_strict((SELECT auth.uid())));

DROP POLICY IF EXISTS sicoob_merged_6e0b5897d7d3da98_insert ON public.pa_singularidades;
CREATE POLICY sicoob_merged_6e0b5897d7d3da98_insert
  ON public.pa_singularidades
  FOR INSERT
  WITH CHECK (public.is_admin_strict((SELECT auth.uid())));

DROP POLICY IF EXISTS sicoob_merged_a75d9d2c389f2daf_delete ON public.pa_singularidades;
CREATE POLICY sicoob_merged_a75d9d2c389f2daf_delete
  ON public.pa_singularidades
  FOR DELETE
  USING (public.is_admin_strict((SELECT auth.uid())));

DROP POLICY IF EXISTS sicoob_merged_accc35cdfa70dbbe_select ON public.pontos_atendimento;
CREATE POLICY sicoob_merged_accc35cdfa70dbbe_select
  ON public.pontos_atendimento
  FOR SELECT
  USING (public.is_admin((SELECT auth.uid())) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role));

DROP POLICY IF EXISTS sicoob_merged_e5d15c576fbf5c18_insert ON public.pontos_atendimento;
CREATE POLICY sicoob_merged_e5d15c576fbf5c18_insert
  ON public.pontos_atendimento
  FOR INSERT
  WITH CHECK (public.is_admin_strict((SELECT auth.uid())));

DROP POLICY IF EXISTS sicoob_merged_eaaa23730c71c651_update ON public.pa_singularidades;
CREATE POLICY sicoob_merged_eaaa23730c71c651_update
  ON public.pa_singularidades
  FOR UPDATE
  USING (public.is_admin_strict((SELECT auth.uid())))
  WITH CHECK (public.is_admin_strict((SELECT auth.uid())));
