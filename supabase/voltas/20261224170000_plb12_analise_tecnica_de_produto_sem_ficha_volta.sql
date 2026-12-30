-- volta de 20261224170000_plb12_analise_tecnica_de_produto_sem_ficha.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='support_request_technical_analysis' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'support_request_technical_analysis', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.support_request_technical_analysis(text,text,text[],text) CASCADE;

COMMIT;
