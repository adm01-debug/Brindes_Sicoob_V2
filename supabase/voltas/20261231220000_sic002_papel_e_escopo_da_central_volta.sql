-- volta de 20261231220000_sic002_papel_e_escopo_da_central.sql
\set ON_ERROR_STOP on
BEGIN;

DO $volta$ BEGIN
  IF to_regprocedure('public.sicoob_central_panel(uuid,date,date)') IS NOT NULL THEN
    DROP FUNCTION public.sicoob_central_panel(uuid,date,date) RESTRICT;
  END IF;
END $volta$;

COMMIT;
