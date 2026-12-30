-- volta de 20261230120000_pla_t076_retencao_revogacao_recuperacao.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_attachment_retention' AND policyname='sicoob_attachment_retention_read') THEN EXECUTE 'DROP POLICY "' || replace('sicoob_attachment_retention_read','"','""') || '" ON public.sicoob_attachment_retention'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_attachment_retention' AND t.tgname='trg_sicoob_attachment_retention_updated_at') THEN EXECUTE 'DROP TRIGGER "' || replace('trg_sicoob_attachment_retention_updated_at','"','""') || '"' || ' ON public.sicoob_attachment_retention';END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_attachment_retention_revogados') IS NOT NULL THEN DROP INDEX public.idx_sicoob_attachment_retention_revogados; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.pla_t076_politica_retencao(text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.pla_t076_politica_retencao(text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.register_sicoob_attachment_retention(text,text,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.register_sicoob_attachment_retention(text,text,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.revoke_sicoob_attachment(text,text,text,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.revoke_sicoob_attachment(text,text,text,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.restore_sicoob_attachment(text,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.restore_sicoob_attachment(text,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.get_sicoob_attachment_retention(text,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.get_sicoob_attachment_retention(text,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.list_sicoob_attachment_retention_sample(integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.list_sicoob_attachment_retention_sample(integer) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_attachment_retention CASCADE;

COMMIT;
