-- volta de 20261227100000_db41_expurgo_em_lotes_das_tabelas_de_telemetria.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF to_regprocedure('public.purge_expired_rows(text,interval,integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.purge_expired_rows(text,interval,integer) RESTRICT'; END IF; END $volta$;

COMMIT;
