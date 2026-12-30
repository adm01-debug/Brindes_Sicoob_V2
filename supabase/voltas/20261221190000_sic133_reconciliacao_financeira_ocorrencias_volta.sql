-- volta de 20261221190000_sic133_reconciliacao_financeira_ocorrencias.sql

\set ON_ERROR_STOP on

BEGIN;

DROP FUNCTION IF EXISTS public.sicoob_incident_reconciliation(timestamptz,timestamptz) CASCADE;

COMMIT;
