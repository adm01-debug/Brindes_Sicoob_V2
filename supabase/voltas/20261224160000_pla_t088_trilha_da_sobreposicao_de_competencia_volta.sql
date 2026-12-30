-- volta de 20261224160000_pla_t088_trilha_da_sobreposicao_de_competencia.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='pa_budget_close_competence' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'pa_budget_close_competence', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.pa_budget_close_competence(uuid,int,int,boolean,boolean,text) CASCADE;

COMMIT;
