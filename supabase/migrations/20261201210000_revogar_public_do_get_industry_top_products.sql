-- Fecha a ACL de public.get_industry_top_products(text[], integer, integer)
--
-- Causa medida: 20261130120000_adm40_industry_trend_window.sql:13-15 faz
-- `DROP FUNCTION IF EXISTS` + `CREATE FUNCTION` para acrescentar as colunas da
-- janela anterior. `CREATE FUNCTION` no Postgres nasce com a ACL default de
-- funcao, que inclui `EXECUTE` para PUBLIC; a migration seguiu com um unico
-- `GRANT ... TO authenticated` (linha 109) e nunca revogou PUBLIC/anon. O DROP
-- apagou junto a ACL restritiva que 20260427114657 (PASSO 3) havia aplicado,
-- onde esta funcao esta listada como RPC de usuario autenticado.
--
-- Estado lido em producao (cfmzkthhgliqelozlmwu) em 01/12/2026 por
-- `SELECT p.proacl FROM pg_proc ...`:
--   {=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- O `=X/postgres` e o PUBLIC. Com isso um visitante nao autenticado podia
-- chamar um SECURITY DEFINER de BI que agrega os produtos mais orcados das
-- empresas de um ramo, passando qualquer lista de company_ids — leitura de
-- dado de orcamento de terceiros sem sessao.
--
-- Efeito: PUBLIC e anon perdem EXECUTE; `authenticated` (o hook de
-- Inteligencia Comercial) e `service_role` continuam com EXECUTE. Nenhum
-- objeto e criado ou removido, nenhum dado e tocado.
--
-- O mesmo gate que achou isso e
-- `npm run check:security-definer-acl` (scripts/check-security-definer-acl.mjs),
-- consumido pelo workflow `security-compliance.yml` no job compliance-audit.

DO $preflight$
BEGIN
  IF to_regprocedure('public.get_industry_top_products(text[], integer, integer)') IS NULL THEN
    RAISE EXCEPTION 'public.get_industry_top_products(text[], integer, integer) nao existe; revogacao cancelada.';
  END IF;
END $preflight$;

REVOKE ALL ON FUNCTION public.get_industry_top_products(text[], integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_industry_top_products(text[], integer, integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer) TO service_role;

-- Assercao: o lote roda numa transacao, entao ACL ainda aberta aborta a
-- aplicacao em vez de deixar o gate vermelho passar.
DO $assert$
BEGIN
  IF has_function_privilege('anon', 'public.get_industry_top_products(text[], integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'get_industry_top_products ainda executavel por anon';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace,
         aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
    WHERE n.nspname = 'public'
      AND p.proname = 'get_industry_top_products'
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'get_industry_top_products ainda executavel por PUBLIC';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.get_industry_top_products(text[], integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'get_industry_top_products perdeu EXECUTE do authenticated';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.get_industry_top_products(text[], integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'get_industry_top_products perdeu EXECUTE do service_role';
  END IF;
END $assert$;

-- =====================================================
-- Down (reversao)
-- =====================================================
-- A ACL anterior, medida em producao antes desta migration, era a default de
-- CREATE FUNCTION (PUBLIC EXECUTE) mais os grants de anon/authenticated/
-- service_role. Para reverter:
--
--   GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer)
--     TO PUBLIC, anon, authenticated, service_role;
--
-- Nenhum objeto foi criado ou removido, entao nao ha dado a restaurar.
