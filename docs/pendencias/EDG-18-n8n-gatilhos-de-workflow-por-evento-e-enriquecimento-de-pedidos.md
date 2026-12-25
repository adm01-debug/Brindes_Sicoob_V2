# EDG-18 — n8n: gatilhos de workflow por evento e enriquecimento de pedidos

- Origem: n8n / webhooks (Edge Functions e integrações)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: automação externa passa a reagir a pedido Sicoob sem atrasar o
  fechamento do pedido, e o dado que o workflow descobre volta para o sistema.

## Estado real conferido

O que já existia, e que NÃO foi reimplementado:

| Peça | Onde | Situação |
| --- | --- | --- |
| Disparo HTTP com HMAC, retry, breaker e log por destino | `supabase/functions/webhook-dispatcher/` | pronto |
| Configuração de destino pela tela | `webhook_configs` (`/admin/conexoes`) e `outbound_webhooks` | pronto |
| Fila de entrada com lease e roteador | `webhook-inbound` + `inbound-webhook-processor` (EDG-17) | pronto |
| Retry dos webhooks que falharam, com claim | `retry_failed_webhook_deliveries` | pronto |
| Contrato e testes do que sai para o n8n | `tests/` (QA-23, DOC-57) | pronto |

As duas lacunas reais eram outras:

1. **Saída sem fila.** O único gatilho por evento era `dispatch_quote_webhook_event`, que faz
   `extensions.http_post` **dentro da transação comercial**. Destino lento travaria o COMMIT do
   pedido; destino fora do ar perdia o evento num `RAISE WARNING`. E o pedido Sicoob
   (`sicoob_orders`) não publicava evento nenhum — só `quotes`, `orders` do e-commerce e kits.
2. **Retorno descartado.** O `inbound-webhook-processor` entregava ao dispatcher e não tinha
   onde gravar o que a automação devolveu. Não existia "enriquecimento".

## O que foi implementado

Migration `supabase/migrations/20261231180000_edg18_fila_de_eventos_e_enriquecimento.sql`:

- **`outbound_event_queue`** — fila durável: `status` (`pending|sending|sent|failed|dead`),
  `attempts`/`max_attempts`, `next_attempt_at`, `leased_until`, `payload_hash` gerado,
  `origin_table`/`origin_id` e índice único de deduplicação. RLS: só `admin` lê; escrita só por
  função `SECURITY DEFINER` ou `service_role`.
- **`enqueue_outbound_event(event, payload, origem, id, tentativas)`** — grava o evento. Só
  enfileira se houver assinante ativo (`outbound_webhooks` ou `webhook_configs`), não duplica e
  trata corrida com `unique_violation`.
- **`claim_outbound_events`** / **`finish_outbound_event`** — lease de 120s (worker que morre
  devolve o evento sozinho) e backoff exponencial 30s→1h; ao esgotar vira `dead` com o erro
  preservado, em vez de girar para sempre.
- **`enqueue_sicoob_order_event`** + trigger em `sicoob_orders` — publica
  `sicoob_order.created`, `sicoob_order.status_changed` e `sicoob_order.amount_changed`. Exceção
  é capturada: integração quebrada não desfaz a operação comercial.
- **`dispatch_outbound_event_worker()`** + cron `outbound-event-worker` (1 min) — chama a edge
  `outbound-event-worker` com o segredo do Vault.
- **`sicoob_orders.enrichment` / `enriched_at`** e **`sicoob_order_enrichments`** — complemento
  atual e histórico de retornos (fonte, origem externa, payload, campos alterados).
- **`enrich_sicoob_order(pedido, fonte, complemento, origem_externa)`** — recusa `id`, `status` e
  `total_amount` (campo protegido: é regra comercial), mescla o resto em `enrichment` e registra o
  histórico com a lista do que mudou. Idempotente: o mesmo payload não altera o resultado.

Edge nova `supabase/functions/outbound-event-worker/`:

- `worker.ts` — núcleo puro: `classificarResposta` (4xx definitivo, 5xx/rede transitório),
  `classificarExcecao`, `montarCorpo` (leva a procedência da fila), `resumirLote`.
- `index.ts` — protegida por `INTERNAL_FUNCTION_SECRET`, reivindica lote, entrega ao
  `webhook-dispatcher` e fecha cada linha com `finish_outbound_event`.

Front:

- `src/lib/sicoob/orderEnrichment.ts` — catálogo dos campos aceitos, `validarComplemento`
  (objeto, campo protegido, data `AAAA-MM-DD` real, URL, chave desconhecida como texto),
  `complementoVisivel`, `chavesDesconhecidas`, `resumoDoComplemento`.
- `src/hooks/sicoob/useOrderEnrichment.ts` — `useOrderEnrichment`, `useOrderEnrichmentHistory`,
  `useApplyOrderEnrichment` (mesmo caminho da automação, pelo painel).
- `src/components/sicoob/orders/OrderEnrichmentCard.tsx` — mostra o complemento, o histórico e,
  para quem gerencia o pedido, o formulário para registrar o JSON devolvido pelo workflow.
- `src/pages/sicoob/orders/OrderDetailPage.tsx` — `EnrichmentSlot` renderizado na coluna lateral.

## Verificado

- `node scripts/check-migration-safety.mjs` → 22 migrations, nenhum achado.
- `node scripts/check-sql-dialect.mjs` → 22 migrations, nenhum achado.
- `npx tsc --noEmit -p tsconfig.app.json` → limpo.
- `npx eslint` nos arquivos tocados → 0 erros (2 avisos `max-lines-per-function`, padrão do repo).
- `npx vitest run tests/lib/order-enrichment.test.ts` → 12 testes passando.
- `deno test --no-check --allow-net supabase/functions/outbound-event-worker/` → 8 testes passando.
- `node scripts/check-route-ref-usage.mjs` → 200 arquivos, nenhum uso indevido.

## NÃO VERIFICADO

- Nenhuma migration aplicada (sem credencial do Supabase nesta sessão).
- A edge `outbound-event-worker` não foi publicada; o cron vai chamá-la e receber 404 até o deploy.
- Nenhum evento real percorreu a fila; nenhum workflow n8n real devolveu complemento.
- A tela não foi aberta autenticada.
