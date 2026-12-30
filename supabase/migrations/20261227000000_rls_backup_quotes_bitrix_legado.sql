-- Corrige a tabela de backup criada pela PLC-43 (20261221150000).
--
-- A PLC-43 criou public._backup_quotes_bitrix_legado_20261221, habilitou RLS e
-- revogou o acesso de PUBLIC/anon/authenticated, mas nao criou policy. RLS sem
-- policy ja nega visitante (negacao implicita), porem audit_empty_rls_policies()
-- exige ao menos uma policy explicita e o workflow "Enterprise Compliance &
-- Audit Reporting" reprovava a main desde entao (job Database RLS Scan).
--
-- Segue o mesmo padrao de 20260928140600_rls_deny_all_internal_tables.sql: a
-- policy RESTRICTIVE USING (false) documenta a intencao sem bloquear
-- service_role, que ignora policies por ter BYPASSRLS. Nada e apagado.

ALTER TABLE public._backup_quotes_bitrix_legado_20261221 ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS deny_non_service_role ON public._backup_quotes_bitrix_legado_20261221;

CREATE POLICY deny_non_service_role ON public._backup_quotes_bitrix_legado_20261221
  AS RESTRICTIVE FOR ALL TO PUBLIC USING (false);
