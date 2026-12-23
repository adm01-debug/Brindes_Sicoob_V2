-- VAR-162: o painel /admin/conexoes (aba MCP) so descobria que uma chave tinha
-- sido revogada pelo cron de revogacao automatica recarregando a pagina, porque
-- a lista era lida uma unica vez. Sem a tabela na publication do Realtime a
-- inscricao do cliente nao recebe evento nenhum — a assinatura fica muda
-- (src/components/admin/connections/McpTab.tsx:78-85).
--
-- Escopo minimo: so a tabela das chaves. O RLS dela ja limita quem enxerga o
-- que, e o Realtime respeita RLS nas linhas transmitidas.
--
-- Sem `REPLICA IDENTITY FULL`: o assinante ignora o payload e apenas recarrega
-- a lista (`() => { load(); }` em McpTab.tsx:83). A chave primaria basta para
-- disparar o evento, e FULL transmitiria a linha inteira — inclusive `key_hash`
-- — para todo assinante autorizado, sem nenhum ganho funcional.

DO $publica$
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
$publica$;
