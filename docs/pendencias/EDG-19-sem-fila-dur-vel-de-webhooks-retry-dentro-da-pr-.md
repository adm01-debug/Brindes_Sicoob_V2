# EDG-19 — Sem fila durável de webhooks: retry dentro da própria requisição

- Origem: n8n / webhooks (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: em instabilidade do destino, eventos se perdem sem rastro.

## Estado real conferido

IMPLEMENTADO — o corpo desta ficha estava desatualizado; o outbox existe e está agendado.

O cabeçalho já dizia RESOLVIDO e o corpo dizia NAO IMPLEMENTADO. Conferi o código: o padrão
descrito no "o que falta" **está lá**, construído em `20261029213000_secure_webhook_dispatcher_callers.sql`.

- **Outbox durável:** `public.webhook_retry_claims` (linha 6) guarda a reserva de cada tentativa,
  com índice único `(webhook_id, event, payload_hash, attempt)` — duas tentativas iguais não podem
  ser reservadas duas vezes.
- **Lease:** a claim ativa bloqueia o reenfileiramento por 15 minutos (linhas 252-253, 308, 321),
  exatamente para o dispatcher não ser chamado de novo enquanto está em backoff.
- **Backoff:** `webhook-dispatcher/index.ts:347-436` respeita `retry_policy` com
  `backoffDelayMs`; o reenfileiramento por fora usa `max_attempts` do próprio webhook (linha 294,
  teto de 5, padrão 3).
- **Sem corrida entre cron e chamada manual:** `pg_try_advisory_xact_lock(20261029, 213000)`
  (linha 214) — a segunda invocação devolve `skipped_busy` em vez de duplicar.
- **Agendado:** `cron.schedule('webhook-retry-failed', '*/10 * * * *', ...)` em
  `20260419132122_…sql:144-148`. A função foi recriada depois com `CREATE OR REPLACE` e a mesma
  assinatura, então o agendamento continua válido.
- **Rastro:** cada tentativa grava em `webhook_deliveries`
  (`webhook-dispatcher/index.ts:366, 390, 423`).

**Risco residual conhecido, fora do escopo deste item:** o contrato é at-least-once e o parceiro
não recebe chave de idempotência no header — o mesmo evento pode chegar duas vezes sem que ele
reconheça a repetição. Isso é o achado do QA em `docs/qa/03-ACHADOS.md:604` e segue aberto.

## O que falta (auditoria)

Nada. O outbox, a lease e o backoff existem desde `20261029213000`.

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

- RESOLVIDO — verificado no código contra a migration e o dispatcher; nenhuma alteração necessária.

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
