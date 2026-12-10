# EDG-16 — Segredos HMAC criados pela UI não chegam às funções

- Origem: n8n / webhooks (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. `webhook-dispatcher/index.ts:47` resolve o segredo via `resolveCredential` (consulta
`integration_credentials`, que é o que `/admin/conexoes` grava, antes do ambiente da edge — comentário no
código já cita "EDG-16"). A decisão de assinar fica em `decidirAssinatura`
(`_shared/webhook-dispatcher-contract.ts:49-66`), pura e com teste próprio
(`dispatch-policy.test.ts`): quando o segredo é exigido e não resolve, devolve
`exigeAssinatura: true, segredo: null` com erro explícito — a entrega é recusada, nunca sai sem assinatura.

## O que falta (auditoria)

nada.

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

- NAO INICIADO
- FECHADO em 09/12/2026: correção já em `main`, ficha não refletia.
