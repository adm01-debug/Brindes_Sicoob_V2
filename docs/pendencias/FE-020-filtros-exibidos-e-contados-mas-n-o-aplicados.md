# FE-020 — Filtros exibidos e contados, mas não aplicados

- Origem: 2. Catálogo e filtros (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: o vendedor marca "Técnica: laser" ou "Novidades", vê "3 filtros ativos" e recebe a lista inteira. Isso gera confiança falsa e propostas erradas.

## Estado real conferido

PRONTO - useCatalogFiltering.ts (applyCatalogFilters) aplica technique/tag/size/activity/marketing/comemorativa via relationalIdFilter + quickOptionsFilter (isNew/newArrival, featured, isKit, hasPersonalization); FiltersPage via filters-page-helpers.ts linhas 273-298 aplica os mesmos predicados.

## O que falta (auditoria)

implementar os predicados que faltam nos dois pipelines, de preferência unificados.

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

- PRONTO — ver a Remedicao de 17/12: os filtros aplicados ao resultado, com teste de contrato.

## Remedição 2026-12-17 (verificação própria)

Filtros exibidos sao aplicados de fato ao resultado.

- `src/pages/filters/filters-page-helpers.ts:234` aplica `isKit`; `:237` aplica `hasPersonalization`;
- teste de contrato `tests/pages/filters-page-helpers.test.ts`.

Medicao: `git grep`/`git ls-tree` contra `origin/main` (88742ea9c); os caminhos acima existem e sao consumidos pelo fluxo. O `o_que_falta` original contava apenas arquivos, nao o uso — por isso o item ficou `PARCIAL` por inercia.
