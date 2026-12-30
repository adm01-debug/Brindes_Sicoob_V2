-- volta de 20261224190500_plc60_cotacoes_institucionais_propostas.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_supplier_proposals' AND policyname='propostas da propria unidade') THEN EXECUTE 'DROP POLICY "' || replace('propostas da propria unidade','"','""') || '" ON public.sicoob_supplier_proposals'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_single_supplier_exceptions' AND policyname='excecoes da propria unidade (leitura)') THEN EXECUTE 'DROP POLICY "' || replace('excecoes da propria unidade (leitura)','"','""') || '" ON public.sicoob_single_supplier_exceptions'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_single_supplier_exceptions' AND policyname='excecoes registradas em nome proprio (escrita)') THEN EXECUTE 'DROP POLICY "' || replace('excecoes registradas em nome proprio (escrita)','"','""') || '" ON public.sicoob_single_supplier_exceptions'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_single_supplier_exceptions' AND policyname='excecoes revogadas por quem autorizou ou admin') THEN EXECUTE 'DROP POLICY "' || replace('excecoes revogadas por quem autorizou ou admin','"','""') || '" ON public.sicoob_single_supplier_exceptions'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_supplier_proposals' AND t.tgname='trg_sicoob_supplier_proposals_audit') THEN EXECUTE 'DROP TRIGGER "' || replace('trg_sicoob_supplier_proposals_audit','"','""') || '"' || ' ON public.sicoob_supplier_proposals';END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_supplier_proposals_quote') IS NOT NULL THEN DROP INDEX public.idx_sicoob_supplier_proposals_quote; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_supplier_proposals_cooperativa') IS NOT NULL THEN DROP INDEX public.idx_sicoob_supplier_proposals_cooperativa; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.uq_sicoob_single_supplier_exceptions_ativa') IS NOT NULL THEN DROP INDEX public.uq_sicoob_single_supplier_exceptions_ativa; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_single_supplier_exceptions_quote') IS NOT NULL THEN DROP INDEX public.idx_sicoob_single_supplier_exceptions_quote; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_proposal_total(integer,numeric,numeric,numeric)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_proposal_total(integer,numeric,numeric,numeric) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_quote_competition_status(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_quote_competition_status(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_supplier_proposals_audit()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_supplier_proposals_audit() RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_supplier_proposals CASCADE;
DROP TABLE IF EXISTS public.sicoob_single_supplier_exceptions CASCADE;

COMMIT;
