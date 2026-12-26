# EDG-17 — `webhook-inbound` registra, mas não processa

- Origem: n8n / webhooks (Edge Functions e integrações)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: dados enviados por parceiros ficam parados num log.

## Estado real conferido

IMPLEMENTADO (roteador + fila + cron) e COMPLETADO nesta rodada (reprocessamento).

### O que já existia

- `supabase/functions/webhook-inbound/index.ts` valida HMAC (segredo vindo de `integration_credentials` pelo
  `resolveCredential`, EDG-16), aplica allowlist de evento (`inbound-policy.ts`), grava em
  `inbound_webhook_events` e **só responde 200 depois da gravação durável**.
- `supabase/functions/webhook-inbound/router.ts:49` — `routeInboundEvent` decide por `source_system` e
  `event_type`: sem origem, evento vazio/`unknown` ou payload ilegível viram `skip` com motivo; o resto vira
  `inbound.<origem>.<evento>`. 6 `Deno.test` em `router.ts`.
- `supabase/functions/inbound-webhook-processor/index.ts` — reivindica com lease
  (`claim_inbound_webhook_events`), consome a fila do `webhook-dispatcher` (que já tem retry, breaker e log)
  e fecha com `finish_inbound_webhook_event`. 4xx do destino encerra como `skipped` (reenvio não melhora).
  Evento de CRM (EDG-13) entra em `crm_deals` em vez de ir ao dispatcher.
- Fila: `20261212030000_edg17_roteador_webhooks_entrada.sql` — colunas `handler_*`, estados
  `pending/handled/skipped/failed`, backoff exponencial 60s→960s (teto 5 tentativas).
- Agendamento: `cron.schedule('inbound-webhook-processor', '*/2 * * * *', ...)` na mesma migration, chamando
  a Edge com o segredo interno do Vault.
- Deploy: `inbound-webhook-processor` está na lista do `deploy-sicoob-functions.yml`.

### O que faltava (e foi feito agora)

**Reprocessamento.** Não havia como reenfileirar um evento encerrado: com `source_system` errado no
endpoint, ou com o destino fora do ar por mais de 5 tentativas, o evento ficava em `skipped`/`failed` para
sempre — o dado do parceiro continuava parado.

`supabase/migrations/20270101090000_edg17_reprocessar_evento_de_entrada.sql`:
- `requeue_inbound_webhook_event(p_event_id, p_reason)` — volta o evento a `pending` **zerando o contador**
  (sem isso ele voltaria já no teto e morreria no primeiro claim), limpa lease e erro, e grava o motivo em
  `handler_error` (`reenfileirado | motivo | anterior=<estado>`).
- Guarda: só `service_role` ou `admin` (`42501` caso contrário), `FOR UPDATE` para não correr com o cron,
  idempotente para evento já `pending`, `P0002` se o id não existir.
- **Detalhe que o teste pegou:** dentro de uma função `SECURITY DEFINER`, `current_user` é o **dono** da
  função, não o chamador — a primeira versão da guarda nunca reconhecia o `service_role`. Corrigido para
  `session_user` (verificado em Postgres 16: `SET SESSION AUTHORIZATION service_role` → dentro da função
  `current_user = postgres`, `session_user = service_role`).
- Índice `idx_inbound_webhook_events_endpoint_status` para listar eventos por endpoint/estado.

Prova: `scripts/qa/simular-reprocessar-evento-entrada.py` — Postgres 16 descartável, aplica a migration de
verdade, **8/8 APROVADO**. Prova negativa: trocando `session_user` de volta por `current_user`, 4/8.
Evidência em `docs/execucao/evidencias/reprocessar-evento-entrada.json`.

### Resíduo conhecido

Não há tela para o operador ver os eventos nem acionar o reprocessamento: a RPC já está pronta e testada,
falta o botão em `/admin/conexoes`. Anotado em "Próximos passos" — a RPC pode ser chamada hoje pelo
`crm-db-bridge`/console sem UI.


## O que falta (auditoria)

roteador por `source_system`/`event_type` com handlers de negócio, fila de processamento e reprocessamento.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO — ver `Estado real conferido` acima.
