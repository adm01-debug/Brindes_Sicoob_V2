-- volta de 20261221190000_sic133_reconciliacao_financeira_ocorrencias.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF to_regprocedure('public.sicoob_incident_reconciliation(timestamptz,timestamptz)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_incident_reconciliation(timestamptz,timestamptz) RESTRICT'; END IF; END $volta$;

COMMIT;
