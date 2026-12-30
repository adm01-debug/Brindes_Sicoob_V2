-- Desfazer de 20261222193000_db26_log_acesso_dado_pessoal_lgpd.sql.
-- Copiado do rascunho do conferente, com uma correcao: o rascunho devolvia a
-- visitante sem login (anon) permissao de INSERT/SELECT/UPDATE/DELETE na trilha
-- de dado pessoal. O desfazer nao pode reabrir acesso a visitante; as linhas de
-- anon foram retiradas e so 'authenticated' recupera o que tinha.
\set ON_ERROR_STOP on
BEGIN;
-- RASCUNHO gerado por conferir-entrega.py a partir da estrutura real. Leia, complete o que estiver em FALTA e rode a conferencia de novo.
BEGIN;
DROP POLICY IF EXISTS "sensitive_access_logs_leitura_auditor" ON public.sensitive_access_logs;
DROP FUNCTION IF EXISTS consultar_dado_pessoal(text,text,text[],text);
DROP FUNCTION IF EXISTS lgpd_resumo_acesso(integer);
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM sensitive_access_logs WHERE "purpose" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: sensitive_access_logs.purpose tem dado'; END IF; ALTER TABLE sensitive_access_logs DROP COLUMN IF EXISTS "purpose"; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM sensitive_access_logs WHERE "user_agent" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: sensitive_access_logs.user_agent tem dado'; END IF; ALTER TABLE sensitive_access_logs DROP COLUMN IF EXISTS "user_agent"; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM sensitive_access_logs WHERE "user_email" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: sensitive_access_logs.user_email tem dado'; END IF; ALTER TABLE sensitive_access_logs DROP COLUMN IF EXISTS "user_email"; END $g$;
ALTER TABLE IF EXISTS sensitive_access_logs DROP CONSTRAINT IF EXISTS "sensitive_access_logs_purpose_check";
DROP INDEX IF EXISTS public."idx_sensitive_access_logs_access_time";
DROP INDEX IF EXISTS public."idx_sensitive_access_logs_table_time";
DROP INDEX IF EXISTS public."idx_sensitive_access_logs_user_time";
GRANT DELETE ON sensitive_access_logs TO authenticated;
GRANT INSERT ON sensitive_access_logs TO authenticated;
GRANT UPDATE ON sensitive_access_logs TO authenticated;
GRANT SELECT ON sensitive_access_logs TO authenticated;
COMMIT;
COMMIT;
