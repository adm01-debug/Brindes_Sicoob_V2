-- volta de 20261227104000_db29_onda2_policies_que_liam_user_roles_direto.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='access_security_settings' AND policyname='admin_manage_access_security_settings') THEN EXECUTE 'DROP POLICY "admin_manage_access_security_settings" ON public.access_security_settings'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_approval_delegations' AND policyname='sicoob_approval_delegations_read_participants') THEN EXECUTE 'DROP POLICY "sicoob_approval_delegations_read_participants" ON public.sicoob_approval_delegations'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_brand_competences' AND policyname='sicoob_brand_competences_read') THEN EXECUTE 'DROP POLICY "sicoob_brand_competences_read" ON public.sicoob_brand_competences'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='pa_singularidades' AND policyname='sicoob_merged_22fc7a23606ab25d_select') THEN EXECUTE 'DROP POLICY "sicoob_merged_22fc7a23606ab25d_select" ON public.pa_singularidades'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='pontos_atendimento' AND policyname='sicoob_merged_3dcad04a9e968c17_delete') THEN EXECUTE 'DROP POLICY "sicoob_merged_3dcad04a9e968c17_delete" ON public.pontos_atendimento'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='pontos_atendimento' AND policyname='sicoob_merged_553eb25fa5255f57_update') THEN EXECUTE 'DROP POLICY "sicoob_merged_553eb25fa5255f57_update" ON public.pontos_atendimento'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='pa_singularidades' AND policyname='sicoob_merged_6e0b5897d7d3da98_insert') THEN EXECUTE 'DROP POLICY "sicoob_merged_6e0b5897d7d3da98_insert" ON public.pa_singularidades'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='pa_singularidades' AND policyname='sicoob_merged_a75d9d2c389f2daf_delete') THEN EXECUTE 'DROP POLICY "sicoob_merged_a75d9d2c389f2daf_delete" ON public.pa_singularidades'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='pontos_atendimento' AND policyname='sicoob_merged_accc35cdfa70dbbe_select') THEN EXECUTE 'DROP POLICY "sicoob_merged_accc35cdfa70dbbe_select" ON public.pontos_atendimento'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='pontos_atendimento' AND policyname='sicoob_merged_e5d15c576fbf5c18_insert') THEN EXECUTE 'DROP POLICY "sicoob_merged_e5d15c576fbf5c18_insert" ON public.pontos_atendimento'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='pa_singularidades' AND policyname='sicoob_merged_eaaa23730c71c651_update') THEN EXECUTE 'DROP POLICY "sicoob_merged_eaaa23730c71c651_update" ON public.pa_singularidades'; END IF; END $volta$;

-- devolve a regra original de 20260916100000
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='access_security_settings' AND policyname='admin_manage_access_security_settings') THEN EXECUTE 'DROP POLICY "admin_manage_access_security_settings" ON public.access_security_settings'; END IF; END $volta$;
CREATE POLICY "admin_manage_access_security_settings" ON public.access_security_settings
FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role::text IN ('admin','dev'))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role::text IN ('admin','dev'))
);

-- devolve as regras originais de 20260916100000
DROP POLICY IF EXISTS "admin_manage_access_security_settings" ON public.access_security_settings;
CREATE POLICY "admin_manage_access_security_settings" ON public.access_security_settings
FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role::text IN ('admin','dev'))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role::text IN ('admin','dev'))
);

DROP POLICY IF EXISTS "admin_manage_access_security_settings" ON public.access_security_settings;
CREATE POLICY "admin_manage_access_security_settings" ON public.access_security_settings
FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role::text IN ('admin','dev'))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role::text IN ('admin','dev'))
);

COMMIT;
