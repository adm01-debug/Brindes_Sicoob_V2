-- volta de 20261224140000_sic141_parametros_operacionais_por_cooperativa.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_parametros_select" ON public.sicoob_parametros_cooperativa;
DROP INDEX IF EXISTS public.sicoob_parametros_uma_vigente CASCADE;
DROP INDEX IF EXISTS public.sicoob_parametros_historico_idx CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_parametros_vigentes' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_parametros_vigentes', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_definir_parametros_cooperativa' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_definir_parametros_cooperativa', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.sicoob_parametros_vigentes(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_definir_parametros_cooperativa(uuid,integer,integer,numeric,integer,text) CASCADE;
DROP TABLE IF EXISTS public.sicoob_parametros_cooperativa CASCADE;

COMMIT;
