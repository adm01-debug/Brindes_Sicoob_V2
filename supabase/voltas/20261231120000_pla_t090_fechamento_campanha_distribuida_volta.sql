-- volta de 20261231120000_pla_t090_fechamento_campanha_distribuida.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_campaign_distribution_closing' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_campaign_distribution_closing', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_campaign_closing_summary' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_campaign_closing_summary', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.sicoob_campaign_distribution_closing(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_campaign_closing_summary(uuid) CASCADE;

COMMIT;
