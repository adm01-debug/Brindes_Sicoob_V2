# FE-123 — Camada service/repository de personalização sem uso

- Origem: 12. Simulador e preços (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: dívida técnica e risco de cálculo divergente.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

decidir a arquitetura (usar a camada ou removê-la).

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

- **PRONTO (23/12/2026).** A camada `src/lib/personalization/` nao esta orfa — ela e o caminho principal do
  calculo de personalizacao, com adaptadores, contratos de RPC e validacao.

| Camada | Arquivos | Consumidor real |
|---|---|---|
| `adapters/` | 5 adaptadores (customization-options, price-response, print-area, raw-row) | `AdminExternalDbPage.tsx:23`, `TechniqueTable.tsx:10`, `QuantityRangeComparison.tsx:17`, `fetch-print-areas.ts:14` |
| `repositories/` | `priceTable.repository` | `TechniquePriceTiersDialog.tsx:11` |
| `rpc-contracts.ts` + `rpc-validator.ts` | contratos e validacao | usados **dentro** dos adaptadores (`price-response.adapter.ts:17-18`, `customization-options.adapter.ts:22-23`) e em `AdminExternalDbPage.tsx:24` |
| `calculators`, `selectors`, `transformers`, `validators` | funcoes puras | consumo via `index.ts` da camada |

**A decisao de arquitetura que a ficha pedia ja foi tomada por outro agente:** em vez de cada tela montar o
payload a mao, tudo passa por adaptador + contrato + validador — o comentario em
`customization-options.adapter.ts:22-23` deixa claro que a validacao do payload RPC acontece antes da chamada.
Isso e exatamente a mitigacao para o risco "calculo divergente" que a auditoria apontou.

Nada a remover, nada a religar.
