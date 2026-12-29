-- PLA-T074: arquivos orfaos no Storage documental Sicoob.
--
-- `sicoob-document-ingest` apaga o objeto na propria tentativa, mas tres
-- caminhos deixam arquivo para tras sem dono: (1) a remocao falha (so loga
-- `cleanup_failed`, index.ts:48-62); (2) o registro no banco fica `unknown` e
-- os objetos sao preservados de proposito para reconciliacao
-- (index.ts:249-252); (3) a requisicao morre entre o upload da quarentena e o
-- registro. Nada recolhia esses arquivos: eles acumulam custo e ficam em
-- bucket privado sem referencia em tabela nenhuma.
--
-- A edge `sicoob-document-orphans` le o estado real (Storage + todas as
-- colunas que apontam para os dois buckets) e so apaga o que ninguem cita,
-- com no minimo 6h de vida (upload em voo nao e orfao). Objeto citado por
-- qualquer tabela e documento vivo e nunca e tocado, inclusive documento
-- anual: retencao de documento fiscal/de entrega e decisao de negocio
-- (SIC-101), nao desta rotina.
--
-- Horario: 12 5 * * * — horario livre na malha de crons (o mais proximo e
-- 47 5, do collections-watcher) e fora da janela de upload dos usuarios.
--
-- O segredo (`sicoob_internal_function_secret`) e o mesmo das demais chamadas
-- internas. Sem ele no Vault, `dispatch_internal_edge` avisa e nao dispara:
-- nada quebra, so nao roda.

CREATE OR REPLACE FUNCTION public.run_sicoob_document_orphans()
RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.dispatch_internal_edge('sicoob-document-orphans', '{"origem":"cron-pla-t074"}'::jsonb);
$fn$;

REVOKE ALL ON FUNCTION public.run_sicoob_document_orphans() FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.run_sicoob_document_orphans() IS
'PLA-T074: dispara a coleta de arquivos orfaos dos buckets sicoob-document-quarantine e sicoob-order-documents.';

SELECT cron.schedule('sicoob-document-orphans', '12 5 * * *', $$SELECT public.run_sicoob_document_orphans();$$);
