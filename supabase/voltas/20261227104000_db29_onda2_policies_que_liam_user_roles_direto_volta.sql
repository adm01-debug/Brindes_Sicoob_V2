-- volta de 20261227104000_db29_onda2_policies_que_liam_user_roles_direto.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "admin_manage_access_security_settings" ON public.access_security_settings;
DROP POLICY IF EXISTS "sicoob_approval_delegations_read_participants" ON public.sicoob_approval_delegations;
DROP POLICY IF EXISTS "sicoob_brand_competences_read" ON public.sicoob_brand_competences;
DROP POLICY IF EXISTS "sicoob_merged_22fc7a23606ab25d_select" ON public.pa_singularidades;
DROP POLICY IF EXISTS "sicoob_merged_3dcad04a9e968c17_delete" ON public.pontos_atendimento;
DROP POLICY IF EXISTS "sicoob_merged_553eb25fa5255f57_update" ON public.pontos_atendimento;
DROP POLICY IF EXISTS "sicoob_merged_6e0b5897d7d3da98_insert" ON public.pa_singularidades;
DROP POLICY IF EXISTS "sicoob_merged_a75d9d2c389f2daf_delete" ON public.pa_singularidades;
DROP POLICY IF EXISTS "sicoob_merged_accc35cdfa70dbbe_select" ON public.pontos_atendimento;
DROP POLICY IF EXISTS "sicoob_merged_e5d15c576fbf5c18_insert" ON public.pontos_atendimento;
DROP POLICY IF EXISTS "sicoob_merged_eaaa23730c71c651_update" ON public.pa_singularidades;
DO $volta$ BEGIN IF to_regprocedure('public.is_admin_strict(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.is_admin_strict(uuid) RESTRICT'; END IF; END $volta$;

COMMIT;
