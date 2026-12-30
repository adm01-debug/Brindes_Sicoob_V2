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
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_proposal_total' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_proposal_total', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_quote_competition_status' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_quote_competition_status', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.sicoob_proposal_total(integer,numeric,numeric,numeric) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_quote_competition_status(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_supplier_proposals_audit() CASCADE;
DROP TABLE IF EXISTS public.sicoob_supplier_proposals CASCADE;
DROP TABLE IF EXISTS public.sicoob_single_supplier_exceptions CASCADE;

COMMIT;
