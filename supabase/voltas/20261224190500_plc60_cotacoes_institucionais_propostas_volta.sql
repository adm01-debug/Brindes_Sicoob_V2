-- volta de 20261224190500_plc60_cotacoes_institucionais_propostas.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "propostas da propria unidade" ON public.sicoob_supplier_proposals;
DROP POLICY IF EXISTS "excecoes da propria unidade (leitura)" ON public.sicoob_single_supplier_exceptions;
DROP POLICY IF EXISTS "excecoes registradas em nome proprio (escrita)" ON public.sicoob_single_supplier_exceptions;
DROP POLICY IF EXISTS "excecoes revogadas por quem autorizou ou admin" ON public.sicoob_single_supplier_exceptions;
DROP TRIGGER IF EXISTS "trg_sicoob_supplier_proposals_audit" ON public.sicoob_supplier_proposals;
DROP INDEX IF EXISTS public.idx_sicoob_supplier_proposals_quote CASCADE;
DROP INDEX IF EXISTS public.idx_sicoob_supplier_proposals_cooperativa CASCADE;
DROP INDEX IF EXISTS public.uq_sicoob_single_supplier_exceptions_ativa CASCADE;
DROP INDEX IF EXISTS public.idx_sicoob_single_supplier_exceptions_quote CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_proposal_total(integer,numeric,numeric,numeric)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_proposal_total(integer,numeric,numeric,numeric) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_quote_competition_status(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_quote_competition_status(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_supplier_proposals_audit()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_supplier_proposals_audit() RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_supplier_proposals CASCADE;
DROP TABLE IF EXISTS public.sicoob_single_supplier_exceptions CASCADE;

COMMIT;
