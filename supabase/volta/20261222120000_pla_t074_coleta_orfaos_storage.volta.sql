\set ON_ERROR_STOP on
-- Desfazer de 20261222120000_pla_t074_coleta_orfaos_storage.sql
-- Remove o cron e a funcao de coleta de orfaos. Nenhum dado e apagado:
-- a funcao so dispara dispatch_internal_edge e nao grava estado proprio.
BEGIN;
SELECT cron.unschedule('sicoob-document-orphans')
  WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sicoob-document-orphans');
DROP FUNCTION IF EXISTS public.run_sicoob_document_orphans();
COMMIT;
