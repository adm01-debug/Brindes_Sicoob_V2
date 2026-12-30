-- volta de 20261224180000_sic015_multiplos_vinculos_e_contexto_ativo.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "user_unit_links_le_proprios" ON public.user_unit_links;
DROP POLICY IF EXISTS "user_active_unit_le_proprio" ON public.user_active_unit;
DROP INDEX IF EXISTS public.user_unit_links_unico_idx CASCADE;
DROP INDEX IF EXISTS public.user_unit_links_user_idx CASCADE;
DROP INDEX IF EXISTS public.user_unit_links_coop_idx CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.current_user_cooperativa_id()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.current_user_cooperativa_id() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.current_user_pa_id()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.current_user_pa_id() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.switch_active_unit(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.switch_active_unit(uuid,uuid) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.user_unit_links CASCADE;
DROP TABLE IF EXISTS public.user_active_unit CASCADE;

COMMIT;
