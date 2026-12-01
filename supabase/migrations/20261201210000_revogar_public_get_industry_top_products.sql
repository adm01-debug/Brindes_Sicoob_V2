-- Fecha a ACL de get_industry_top_products(text[], integer, integer).
--
-- Causa medida em produção (`cfmzkthhgliqelozlmwu`) em 01/12/2026 pelo RPC
-- public.audit_security_definer_acl(), o mesmo consumido por
-- scripts/check-security-definer-acl.mjs e pelo check obrigatório
-- `compliance-audit`:
--
--   get_industry_top_products(_company_ids text[], _days integer, _limit integer)
--     -> "anon tem EXECUTE fora das assinaturas revisadas"
--     -> "PUBLIC tem EXECUTE"
--
-- proacl lido no mesmo dia:
--   =X/postgres | postgres=X/postgres | anon=X/postgres | authenticated=X/postgres | service_role=X/postgres
--
-- Por que a exposição apareceu: 20261130120000_adm40_industry_trend_window.sql
-- precisou de DROP + CREATE (RETURNS TABLE não muda em CREATE OR REPLACE). O
-- DROP descartou a ACL ajustada e o CREATE recebeu a ACL default do schema
-- public — EXECUTE para PUBLIC, mais o ALTER DEFAULT PRIVILEGES do Supabase, que
-- concede EXECUTE a anon/authenticated/service_role em toda função nova. A
-- migration concedeu a authenticated, mas não revogou PUBLIC nem anon.
--
-- Risco real: a função é SECURITY DEFINER e lê quotes/quote_items por
-- client_id. O corpo tem `auth.uid() IS NOT NULL` no WHERE, então um visitante
-- anônimo recebe zero linhas — mas a barreira é uma linha dentro do corpo, não
-- a ACL. Revogar põe a barreira na borda, que é o contrato do repositório para
-- SECURITY DEFINER.
--
-- Quem perde acesso: ninguém. O único consumidor é src/hooks/useIndustryTrends.ts,
-- que chama via cliente autenticado (papel `authenticated`), e o GRANT para
-- authenticated é preservado abaixo.

DO $sicoob_acl_industry$
BEGIN
  IF to_regprocedure('public.get_industry_top_products(text[], integer, integer)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.get_industry_top_products(text[], integer, integer) FROM PUBLIC';
    EXECUTE 'REVOKE ALL ON FUNCTION public.get_industry_top_products(text[], integer, integer) FROM anon';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer) TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer) TO service_role';
  END IF;
END $sicoob_acl_industry$;

-- Assercao: o lote roda numa única transação, então ACL ainda aberta aborta a
-- aplicação em vez de deixar o check obrigatório vermelho.
DO $sicoob_acl_industry_assert$
BEGIN
  IF to_regprocedure('public.get_industry_top_products(text[], integer, integer)') IS NULL THEN
    RAISE EXCEPTION 'get_industry_top_products(text[], integer, integer) não existe; allowlist fora de ordem';
  END IF;

  IF has_function_privilege('anon', 'public.get_industry_top_products(text[], integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'get_industry_top_products ainda executável por anon';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
    WHERE n.nspname = 'public'
      AND p.proname = 'get_industry_top_products'
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'get_industry_top_products ainda executável por PUBLIC';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.get_industry_top_products(text[], integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'get_industry_top_products perdeu EXECUTE do authenticated';
  END IF;
END $sicoob_acl_industry_assert$;

-- =====================================================
-- Down (reversão)
-- =====================================================
-- A ACL anterior, medida em produção antes desta migration, era a default do
-- schema mais os grants do Supabase. Nenhum objeto é criado ou removido aqui,
-- então não há dado a restaurar:
--
--   GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer) TO PUBLIC, anon;
