-- volta de 20261228170000_pla_t043_rascunho_por_unidade_e_expiracao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "users can view own drafts" ON public.simulator_wizard_drafts;
DROP POLICY IF EXISTS "users can insert own drafts" ON public.simulator_wizard_drafts;
DROP TRIGGER IF EXISTS "renew_simulator_wizard_drafts_expiry" ON public.simulator_wizard_drafts;
DROP INDEX IF EXISTS public.idx_simulator_wizard_drafts_ator_unidade;
DROP INDEX IF EXISTS public.idx_simulator_wizard_drafts_expiracao;
DROP FUNCTION IF EXISTS public.renew_simulator_wizard_draft() CASCADE;
DROP FUNCTION IF EXISTS public.purge_expired_simulator_wizard_drafts() CASCADE;

COMMIT;
