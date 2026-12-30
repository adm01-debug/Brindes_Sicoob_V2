-- volta de 20261225090000_sic027_remanejamento_de_verba_entre_pas.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sis027_remanejamentos_select" ON public.sis027_remanejamentos;
DROP POLICY IF EXISTS "sis027_remanejamentos_anon_deny" ON public.sis027_remanejamentos;
DROP INDEX IF EXISTS public.idx_sis027_coop_competencia CASCADE;
DROP INDEX IF EXISTS public.idx_sis027_origem CASCADE;
DROP INDEX IF EXISTS public.idx_sis027_destino CASCADE;
DROP FUNCTION IF EXISTS public._sis027_saldo_livre_pa(uuid,integer,integer,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.remanejar_verba_pa(uuid,uuid,integer,integer,numeric,text) CASCADE;
DROP TABLE IF EXISTS public.sis027_remanejamentos CASCADE;

COMMIT;
