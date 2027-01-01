-- Desfazer de 20261218260000_var162_realtime_chaves_mcp.sql (VAR-162).
-- Volta ao estado anterior: mcp_api_keys sai da publication do Realtime e a
-- REPLICA IDENTITY volta ao padrao (DEFAULT). A tabela e o RLS dela nao mudam:
-- o painel /admin/conexoes volta a precisar de recarregar a pagina para ver
-- chave revogada, e nada mais.
\set ON_ERROR_STOP on
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime'
       AND schemaname = 'public'
       AND tablename = 'mcp_api_keys'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.mcp_api_keys;
  END IF;
END
$$;

ALTER TABLE public.mcp_api_keys REPLICA IDENTITY DEFAULT;

COMMIT;