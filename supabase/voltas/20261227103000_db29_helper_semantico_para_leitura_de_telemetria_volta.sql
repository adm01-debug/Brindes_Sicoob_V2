-- volta de 20261227103000_db29_helper_semantico_para_leitura_de_telemetria.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_merged_4bb6533070d1ac18_select" ON public.telemetry_events;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='can_read_telemetry' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'can_read_telemetry', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.can_read_telemetry(uuid) CASCADE;

COMMIT;
