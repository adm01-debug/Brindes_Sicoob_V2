-- volta de 20261228170000_pla_t043_rascunho_por_unidade_e_expiracao.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='simulator_wizard_drafts' AND policyname='users can view own drafts') THEN EXECUTE 'DROP POLICY "' || replace('users can view own drafts','"','""') || '" ON public.simulator_wizard_drafts'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='simulator_wizard_drafts' AND policyname='users can insert own drafts') THEN EXECUTE 'DROP POLICY "' || replace('users can insert own drafts','"','""') || '" ON public.simulator_wizard_drafts'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='simulator_wizard_drafts' AND t.tgname='renew_simulator_wizard_drafts_expiry') THEN EXECUTE 'DROP TRIGGER "' || replace('renew_simulator_wizard_drafts_expiry','"','""') || '"' || ' ON public.simulator_wizard_drafts';END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='simulator_wizard_drafts' AND column_name='unit_id') THEN ALTER TABLE public.simulator_wizard_drafts DROP COLUMN unit_id CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='simulator_wizard_drafts' AND column_name='expires_at') THEN ALTER TABLE public.simulator_wizard_drafts DROP COLUMN expires_at CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_simulator_wizard_drafts_ator_unidade') IS NOT NULL THEN DROP INDEX public.idx_simulator_wizard_drafts_ator_unidade; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_simulator_wizard_drafts_expiracao') IS NOT NULL THEN DROP INDEX public.idx_simulator_wizard_drafts_expiracao; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.renew_simulator_wizard_draft()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.renew_simulator_wizard_draft() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.purge_expired_simulator_wizard_drafts()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.purge_expired_simulator_wizard_drafts() RESTRICT'; END IF; END $volta$;

DROP POLICY IF EXISTS "Users can delete own drafts" ON public.simulator_wizard_drafts;
CREATE POLICY "Users can delete own drafts" ON public.simulator_wizard_drafts AS PERMISSIVE FOR DELETE TO authenticated
  USING (user_id = ( SELECT auth.uid() AS uid));

DROP POLICY IF EXISTS "Users can insert own drafts" ON public.simulator_wizard_drafts;
CREATE POLICY "Users can insert own drafts" ON public.simulator_wizard_drafts AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (user_id = ( SELECT auth.uid() AS uid));

DROP POLICY IF EXISTS "Users can update own drafts" ON public.simulator_wizard_drafts;
CREATE POLICY "Users can update own drafts" ON public.simulator_wizard_drafts AS PERMISSIVE FOR UPDATE TO authenticated
  USING (user_id = ( SELECT auth.uid() AS uid))
  WITH CHECK (user_id = ( SELECT auth.uid() AS uid));

DROP POLICY IF EXISTS "Users can view own drafts" ON public.simulator_wizard_drafts;
CREATE POLICY "Users can view own drafts" ON public.simulator_wizard_drafts AS PERMISSIVE FOR SELECT TO authenticated
  USING (user_id = ( SELECT auth.uid() AS uid));

COMMIT;
