-- ---------------------------------------------------------------------------
-- Cura do gate "Enterprise Compliance & Audit Reporting" (scan-rls-security.mjs)
--
-- A PLC-42 (20261221120000_plc42_crm_nativo_substitui_bitrix24.sql) cria os
-- backups `_backup_bitrix_*_20261221` com RLS ligado e REVOKE total, mas sem
-- nenhuma policy. `audit_empty_rls_policies()` (20260922224400) acusa tabela
-- publica com RLS e zero policy, e o gate de CI fica vermelho.
--
-- Mesmo padrao de 20260928140600_rls_deny_all_internal_tables.sql: RESTRICTIVE
-- USING (false) documenta a intencao "so service_role" e nao bloqueia o
-- service_role, que ignora policies por ter BYPASSRLS.
--
-- Idempotente e tolerante a ausencia: se o ambiente nao tem a tabela (ex.: banco
-- novo onde a PLC-42 nao rodou), nao faz nada.
-- ---------------------------------------------------------------------------
DO $politicas$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'public._backup_bitrix_clients_20261221',
    'public._backup_bitrix_deals_20261221',
    'public._backup_bitrix_sync_logs_20261221'
  ] LOOP
    IF to_regclass(v_table) IS NULL THEN
      CONTINUE;
    END IF;

    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', v_table);
    EXECUTE format(
      'DROP POLICY IF EXISTS deny_non_service_role ON %s',
      v_table
    );
    EXECUTE format(
      'CREATE POLICY deny_non_service_role ON %s AS RESTRICTIVE FOR ALL TO PUBLIC USING (false)',
      v_table
    );
  END LOOP;
END $politicas$;
