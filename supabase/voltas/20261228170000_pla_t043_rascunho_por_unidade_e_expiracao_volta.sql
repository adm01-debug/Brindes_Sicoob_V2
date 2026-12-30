-- volta de 20261228170000_pla_t043_rascunho_por_unidade_e_expiracao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "users can view own drafts" ON public.simulator_wizard_drafts;
DROP POLICY IF EXISTS "users can insert own drafts" ON public.simulator_wizard_drafts;
DROP TRIGGER IF EXISTS "renew_simulator_wizard_drafts_expiry" ON public.simulator_wizard_drafts;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='simulator_wizard_drafts' AND column_name='unit_id') THEN ALTER TABLE public.simulator_wizard_drafts DROP COLUMN unit_id CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='simulator_wizard_drafts' AND column_name='expires_at') THEN ALTER TABLE public.simulator_wizard_drafts DROP COLUMN expires_at CASCADE; END IF; END $volta$;
DROP INDEX IF EXISTS public.idx_simulator_wizard_drafts_ator_unidade CASCADE;
DROP INDEX IF EXISTS public.idx_simulator_wizard_drafts_expiracao CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.renew_simulator_wizard_draft()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.renew_simulator_wizard_draft() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.purge_expired_simulator_wizard_drafts()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.purge_expired_simulator_wizard_drafts() RESTRICT'; END IF; END $volta$;

COMMIT;
