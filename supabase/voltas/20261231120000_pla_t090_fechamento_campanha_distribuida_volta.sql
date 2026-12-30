-- volta de 20261231120000_pla_t090_fechamento_campanha_distribuida.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF to_regprocedure('public.sicoob_campaign_distribution_closing(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_campaign_distribution_closing(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_campaign_closing_summary(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_campaign_closing_summary(uuid) RESTRICT'; END IF; END $volta$;

COMMIT;
