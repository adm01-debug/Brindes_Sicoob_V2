# EDG-56 — Testes e scripts de integração placeholder

- Origem: Governança (documentação, segredos, capacidade) (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: regressões nas integrações passam pelo CI sem serem pegas.

## Estado real conferido

**RESOLVIDO — os testes deixaram de ser placeholder.** A ficha pedia "testes reais de `webhook-inbound`/`webhook-dispatcher`". Eles existem e foram executados nesta auditoria.

```
npx vitest run tests/edge-functions/webhook-inbound-assinatura.test.ts                 tests/edge-functions/webhook-dispatcher-notification-configs.test.ts                 tests/p0/webhooks-resilience.test.ts
→ Test Files 3 passed (3) | Tests 31 passed (31)
```

| Arquivo | Casos | O que cobre |
| --- | --- | --- |
| `tests/edge-functions/webhook-inbound-assinatura.test.ts` | 5 | HMAC com `x-signature-256`/`sha256=`, corpo **cru** (não JSON re-serializado), corpo adulterado, segredo errado, determinismo |
| `tests/edge-functions/webhook-dispatcher-notification-configs.test.ts` | 20 | orçamento de 45 s para 3 repetições, espera absurda limitada a 15 s, valores nulos não zeram tentativas, truncamento acima de 2 KB |
| `tests/p0/webhooks-resilience.test.ts` | 6 | backoff com jitter, não repete erro permanente, **HMAC inválido é rejeitado antes de processar**, limite de stream e de resposta |

Os cenários P0 pedidos estão cobertos: assinatura, falha permanente e limite de recurso.

## O que falta (auditoria)

Nada nos cenários P0 de webhook. O que segue sem teste é a entrega ponta a ponta contra o Supabase real, que é smoke e não unitário.

## Camadas afetadas

- tests/edge-functions/webhook-inbound-assinatura.test.ts, tests/edge-functions/webhook-dispatcher-notification-configs.test.ts, tests/p0/webhooks-resilience.test.ts

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
