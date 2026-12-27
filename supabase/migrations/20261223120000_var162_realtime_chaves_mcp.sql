-- VAR-162: o painel /admin/conexoes (aba MCP) so descobria que uma chave tinha
-- sido revogada pelo cron de revogacao automatica recarregando a pagina, porque
-- o dono do dado era lido uma unica vez. O assinante ja existe no front
-- (src/components/admin/connections/McpTab.tsx:78-85), mas sem a tabela na
-- publication do Realtime a inscricao fica muda: nao recebe evento nenhum.
--
-- Por que e arquivo novo e nao a edicao de 20261218260000: aquele arquivo ja
-- esta mesclado e `scripts/check-migration-immutability.mjs` barra edicao; o
-- Supabase rastreia por NOME, entao editar nao faria o banco reaplicar.
--
-- Escopo minimo: so a tabela das chaves. O RLS dela limita quem enxerga o que,
-- e o Realtime respeita RLS nas linhas transmitidas.
--
-- Sem `REPLICA IDENTITY FULL`, que a primeira redacao aplicava: o assinante
-- ignora o payload e apenas recarrega a lista (`() => { load(); }` em
-- McpTab.tsx:83). A chave primaria ja dispara o evento; FULL transmitiria a
-- linha inteira — inclusive `key_hash` — para todo assinante autorizado, sem
-- nenhum ganho funcional.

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
