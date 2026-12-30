-- volta de 20261221190000_sic133_reconciliacao_financeira_ocorrencias.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_incident_reconciliation' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_incident_reconciliation', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.sicoob_incident_reconciliation(timestamptz,timestamptz) CASCADE;

COMMIT;
