-- Desfazer de 20261226134300_edg43_monitor_unico_de_erros.sql.
-- Copiado do rascunho do conferente; o rascunho devolveu o original (SIM).
\set ON_ERROR_STOP on
BEGIN;
-- RASCUNHO gerado por conferir-entrega.py a partir da estrutura real. Leia, complete o que estiver em FALTA e rode a conferencia de novo.
BEGIN;
DROP POLICY IF EXISTS "Authenticated users can insert own telemetry" ON public."query_telemetry";
CREATE POLICY "Authenticated users can insert own telemetry" ON public.query_telemetry AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
DROP FUNCTION IF EXISTS record_error_monitor_run(text,uuid);
DROP FUNCTION IF EXISTS run_error_monitor_now();
-- Desfazer nunca devolve acesso a visitante: a 20261226134300 faz
-- REVOKE INSERT ... FROM anon, authenticated, entao a volta restaura apenas
-- quem tinha o privilegio de fato (authenticated). O anon segue sem INSERT.
GRANT INSERT ON query_telemetry TO authenticated;
COMMIT;
COMMIT;
