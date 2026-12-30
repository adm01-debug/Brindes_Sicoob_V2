-- volta de 20261227100000_db41_expurgo_em_lotes_das_tabelas_de_telemetria.sql

\set ON_ERROR_STOP on

BEGIN;

DROP FUNCTION IF EXISTS public.purge_expired_rows(text,interval,integer) CASCADE;

COMMIT;
