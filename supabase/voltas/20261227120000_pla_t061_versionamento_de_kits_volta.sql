-- volta de 20261227120000_pla_t061_versionamento_de_kits.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "kit_template_versions_leitura" ON public.kit_template_versions;
DROP POLICY IF EXISTS "kit_template_item_changes_leitura" ON public.kit_template_item_changes;
DROP TRIGGER IF EXISTS "trg_kit_templates_versiona" ON public.kit_templates;
DROP INDEX IF EXISTS public.idx_kit_template_versions_kit CASCADE;
DROP INDEX IF EXISTS public.idx_kit_template_item_changes_kit CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.registrar_versao_do_kit()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.registrar_versao_do_kit() RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.kit_template_versions CASCADE;
DROP TABLE IF EXISTS public.kit_template_item_changes CASCADE;

COMMIT;
