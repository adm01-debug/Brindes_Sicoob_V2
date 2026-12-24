-- VAR-162: o painel /admin/conexoes (aba MCP) so descobria que uma chave tinha
-- sido revogada pelo cron de revogacao automatica recarregando a pagina, porque
-- a lista era lida uma unica vez. Sem a tabela na publication do Realtime a
-- inscricao do cliente nao recebe evento nenhum — a assinatura ficaria muda.
--
-- Escopo minimo: so a tabela das chaves. O RLS dela ja limita quem enxerga o
-- que, e o Realtime respeita RLS nas linhas transmitidas.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime'
       AND schemaname = 'public'
       AND tablename = 'mcp_api_keys'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.mcp_api_keys;
  END IF;
END
$$;

-- REPLICA IDENTITY FULL para o payload de UPDATE/DELETE trazer a linha inteira;
-- sem isso o cliente recebe so a chave primaria e nao consegue distinguir a
-- revogacao de qualquer outra alteracao.
ALTER TABLE public.mcp_api_keys REPLICA IDENTITY FULL;
