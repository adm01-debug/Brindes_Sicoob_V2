-- volta de 20270102090000_edg34_rechecar_analise_de_arquivo.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF to_regclass('public.idx_file_scan_logs_analise_pendente') IS NOT NULL THEN DROP INDEX public.idx_file_scan_logs_analise_pendente; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.dispatch_recheck_file_scans()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.dispatch_recheck_file_scans() RESTRICT'; END IF; END $volta$;

COMMIT;
