# FE-083 — Componentes de orçamento de versões anteriores sem uso

- Origem: 8. Orçamentos (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: manutenção duplicada.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

remover ou reaproveitar (ex.: o seletor de template no construtor).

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

- **PRONTO (23/12/2026).** Os componentes de orcamento estao todos em uso, e o seletor de template que a
  auditoria sugeria reaproveitar **ja esta no construtor de mockup**.

| Peca | Onde aparece |
|---|---|
| `TemplateSelector` | `src/components/mockup/MockupTemplatesMenu.tsx:12,165` |
| `PriceTableRepository` (tabela de precos por faixa) | `src/components/admin/techniques-manager/TechniquePriceTiersDialog.tsx:11` |
| `buildTecnicaUpdatePayload` | `src/components/admin/techniques-manager/TechniqueTable.tsx:10` |
| `adaptPriceResponse` | `src/components/simulator/wizard/QuantityRangeComparison.tsx:17` |
| `adaptPriceResponse` / `fetch-print-areas` | `src/lib/fetch-print-areas.ts:14` |

**Medicao:** percorri os 40+ arquivos de `src/components/quotes/` procurando importador de cada um — **zero**
sem uso. Nao ha "manutencao duplicada" a resolver: a familia atual e a unica.
