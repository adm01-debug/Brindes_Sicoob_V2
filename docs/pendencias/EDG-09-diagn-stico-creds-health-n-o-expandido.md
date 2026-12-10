# EDG-09 — Diagnóstico `creds_health` não expandido

- Origem: Catálogo / bridge (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: diagnóstico de credencial do chat e do catálogo continua manual.

## Estado real conferido

`?op=creds_health` já está exposto em `expert-chat/index.ts:613-624` e `external-db-bridge/index.ts:471-482`, exatamente como pedido pelo doc.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/functions/expert-chat/index.ts:613 e supabase/functions/external-db-bridge/index.ts:471 já checam `searchParams.get("op") === "creds_health"` e respondem o diagnóstico (com tratamento de erro nas linhas 624 e 482 respectivamente).
