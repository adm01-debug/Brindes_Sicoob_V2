-- volta de 20261231120000_pla_t090_fechamento_campanha_distribuida.sql

\set ON_ERROR_STOP on

BEGIN;

DROP FUNCTION IF EXISTS public.sicoob_campaign_distribution_closing(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_campaign_closing_summary(uuid) CASCADE;

COMMIT;
