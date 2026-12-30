-- volta de 20261227120000_pla_t061_versionamento_de_kits.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='kit_template_versions' AND policyname='kit_template_versions_leitura') THEN EXECUTE 'DROP POLICY "' || replace('kit_template_versions_leitura','"','""') || '" ON public.kit_template_versions'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='kit_template_item_changes' AND policyname='kit_template_item_changes_leitura') THEN EXECUTE 'DROP POLICY "' || replace('kit_template_item_changes_leitura','"','""') || '" ON public.kit_template_item_changes'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='kit_templates' AND t.tgname='trg_kit_templates_versiona') THEN EXECUTE 'DROP TRIGGER "' || replace('trg_kit_templates_versiona','"','""') || '"' || ' ON public.kit_templates';END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_kit_template_versions_kit') IS NOT NULL THEN DROP INDEX public.idx_kit_template_versions_kit; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_kit_template_item_changes_kit') IS NOT NULL THEN DROP INDEX public.idx_kit_template_item_changes_kit; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.registrar_versao_do_kit()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.registrar_versao_do_kit() RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.kit_template_versions CASCADE;
DROP TABLE IF EXISTS public.kit_template_item_changes CASCADE;

COMMIT;
