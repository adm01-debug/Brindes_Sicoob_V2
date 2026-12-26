# PLA-T005 — Homologação segregada e personas de duas cooperativas

- Origem: Fase 1 — Governança, ambientes e evidências (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
- Impacto no negocio: testes rodam no mesmo banco que vai virar produção e não provam que uma cooperativa não vê a outra.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

ambiente segregado (ou allowlist de `project_ref`), dados sintéticos de 2 cooperativas, PAs, delegados e 3 destinos, e rotina de limpeza.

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

## Levantamento (2026-12-24)

Depende de decisão de modelo multi-tenant, agrupada com PLA-T024 e DB-35: hoje só **4 tabelas** de `public` têm `cooperativa_id`; `quotes` usa `organization_id`/`seller_id` e `sicoob_orders` não tem nenhum dos dois. `supabase/functions/rls-integration-tests/index.ts` cobre a matriz por papel (seller × admin × SELECT/UPDATE/DELETE × own/other) mas não tem recorte por cooperativa, porque não há substrato para recortar.

Construir o teste de "uma cooperativa não vê a outra" antes de decidir o modelo produziria teste sobre colunas que não existem.

**Aguarda decisão do dono** (agrupada com PLA-T024 + SIC-026 + SIC-061).
