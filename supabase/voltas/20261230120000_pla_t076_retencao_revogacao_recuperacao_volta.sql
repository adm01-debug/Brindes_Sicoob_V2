-- volta de 20261230120000_pla_t076_retencao_revogacao_recuperacao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_attachment_retention_read" ON public.sicoob_attachment_retention;
DROP TRIGGER IF EXISTS "trg_sicoob_attachment_retention_updated_at" ON public.sicoob_attachment_retention;
DROP INDEX IF EXISTS public.idx_sicoob_attachment_retention_revogados CASCADE;
DROP FUNCTION IF EXISTS public.pla_t076_politica_retencao(text) CASCADE;
DROP FUNCTION IF EXISTS public.register_sicoob_attachment_retention(text,text,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.revoke_sicoob_attachment(text,text,text,text) CASCADE;
DROP FUNCTION IF EXISTS public.restore_sicoob_attachment(text,text) CASCADE;
DROP FUNCTION IF EXISTS public.get_sicoob_attachment_retention(text,text) CASCADE;
DROP FUNCTION IF EXISTS public.list_sicoob_attachment_retention_sample(integer) CASCADE;
DROP TABLE IF EXISTS public.sicoob_attachment_retention CASCADE;

COMMIT;
