-- Desfaz 20261221190000 (ocorrencias da reconciliacao financeira).
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.sicoob_incident_reconciliation(timestamp with time zone,timestamp with time zone);
COMMIT;
