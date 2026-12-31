-- Desfazer de 20261227000000_rls_backup_quotes_bitrix_legado.sql.
-- Volta ao estado anterior: tabela de backup sem policy explicita (a PLC-43 nao
-- criou nenhuma). A RLS continua LIGADA e PUBLIC/anon/authenticated continuam sem
-- GRANT, entao a tabela segue fechada por negacao implicita -- so o service_role
-- (BYPASSRLS) enxerga. Nada e apagado: nem tabela, nem linha, nem coluna.
--
-- Aviso: com a policy removida, audit_empty_rls_policies() volta a acusar esta
-- tabela e o workflow "Enterprise Compliance & Audit Reporting" reprova. Isso e o
-- efeito esperado de desfazer esta correcao.
\set ON_ERROR_STOP on
BEGIN;

DROP POLICY IF EXISTS deny_non_service_role ON public._backup_quotes_bitrix_legado_20261221;

COMMIT;
