-- volta de 20261225090000_sic027_remanejamento_de_verba_entre_pas.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sis027_remanejamentos' AND policyname='sis027_remanejamentos_select') THEN EXECUTE 'DROP POLICY "' || replace('sis027_remanejamentos_select','"','""') || '" ON public.sis027_remanejamentos'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sis027_remanejamentos' AND policyname='sis027_remanejamentos_anon_deny') THEN EXECUTE 'DROP POLICY "' || replace('sis027_remanejamentos_anon_deny','"','""') || '" ON public.sis027_remanejamentos'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sis027_coop_competencia') IS NOT NULL THEN DROP INDEX public.idx_sis027_coop_competencia; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sis027_origem') IS NOT NULL THEN DROP INDEX public.idx_sis027_origem; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sis027_destino') IS NOT NULL THEN DROP INDEX public.idx_sis027_destino; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public._sis027_saldo_livre_pa(uuid,integer,integer,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public._sis027_saldo_livre_pa(uuid,integer,integer,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.remanejar_verba_pa(uuid,uuid,integer,integer,numeric,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.remanejar_verba_pa(uuid,uuid,integer,integer,numeric,text) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sis027_remanejamentos CASCADE;

COMMIT;
