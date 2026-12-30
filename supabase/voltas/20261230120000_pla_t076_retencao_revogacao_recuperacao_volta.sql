-- volta de 20261230120000_pla_t076_retencao_revogacao_recuperacao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_attachment_retention_read" ON public.sicoob_attachment_retention;
DROP TRIGGER IF EXISTS "trg_sicoob_attachment_retention_updated_at" ON public.sicoob_attachment_retention;
DROP INDEX IF EXISTS public.idx_sicoob_attachment_retention_revogados CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='pla_t076_politica_retencao' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'pla_t076_politica_retencao', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='register_sicoob_attachment_retention' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'register_sicoob_attachment_retention', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='revoke_sicoob_attachment' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'revoke_sicoob_attachment', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='restore_sicoob_attachment' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'restore_sicoob_attachment', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='get_sicoob_attachment_retention' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'get_sicoob_attachment_retention', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='list_sicoob_attachment_retention_sample' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'list_sicoob_attachment_retention_sample', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.pla_t076_politica_retencao(text) CASCADE;
DROP FUNCTION IF EXISTS public.register_sicoob_attachment_retention(text,text,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.revoke_sicoob_attachment(text,text,text,text) CASCADE;
DROP FUNCTION IF EXISTS public.restore_sicoob_attachment(text,text) CASCADE;
DROP FUNCTION IF EXISTS public.get_sicoob_attachment_retention(text,text) CASCADE;
DROP FUNCTION IF EXISTS public.list_sicoob_attachment_retention_sample(integer) CASCADE;
DROP TABLE IF EXISTS public.sicoob_attachment_retention CASCADE;

COMMIT;
