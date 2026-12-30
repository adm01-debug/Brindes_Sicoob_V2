-- volta de 20261224180000_sic015_multiplos_vinculos_e_contexto_ativo.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "user_unit_links_le_proprios" ON public.user_unit_links;
DROP POLICY IF EXISTS "user_active_unit_le_proprio" ON public.user_active_unit;
DROP INDEX IF EXISTS public.user_unit_links_unico_idx CASCADE;
DROP INDEX IF EXISTS public.user_unit_links_user_idx CASCADE;
DROP INDEX IF EXISTS public.user_unit_links_coop_idx CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='current_user_cooperativa_id' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'current_user_cooperativa_id', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='current_user_pa_id' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'current_user_pa_id', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='switch_active_unit' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'switch_active_unit', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.current_user_cooperativa_id() CASCADE;
DROP FUNCTION IF EXISTS public.current_user_pa_id() CASCADE;
DROP FUNCTION IF EXISTS public.switch_active_unit(uuid,uuid) CASCADE;
DROP TABLE IF EXISTS public.user_unit_links CASCADE;
DROP TABLE IF EXISTS public.user_active_unit CASCADE;

COMMIT;
