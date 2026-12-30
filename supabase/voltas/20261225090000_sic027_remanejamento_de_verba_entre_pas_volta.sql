-- volta de 20261225090000_sic027_remanejamento_de_verba_entre_pas.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sis027_remanejamentos_select" ON public.sis027_remanejamentos;
DROP POLICY IF EXISTS "sis027_remanejamentos_anon_deny" ON public.sis027_remanejamentos;
DROP INDEX IF EXISTS public.idx_sis027_coop_competencia CASCADE;
DROP INDEX IF EXISTS public.idx_sis027_origem CASCADE;
DROP INDEX IF EXISTS public.idx_sis027_destino CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public._sis027_saldo_livre_pa(uuid,integer,integer,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public._sis027_saldo_livre_pa(uuid,integer,integer,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.remanejar_verba_pa(uuid,uuid,integer,integer,numeric,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.remanejar_verba_pa(uuid,uuid,integer,integer,numeric,text) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sis027_remanejamentos CASCADE;

COMMIT;
