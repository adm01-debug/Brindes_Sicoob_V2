# FE-112 — Comparar kits e dados mock do construtor sem uso

- Origem: 11. Kits (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o vendedor não compara alternativas de kit lado a lado.

## Estado real conferido

`KitComparisonDialog` recebe `compareKits` derivado dos kits reais da biblioteca do vendedor (`myKits`, filtrados pela seleção do usuário em `KitLibraryPage.tsx:543,617-624`), sem dado mock.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): `KitComparisonDialog` (src/components/kit-builder/KitComparisonDialog.tsx) está ligado em `src/pages/KitLibraryPage.tsx:37,742` com dados reais: `compareKits` vem de `myKits.filter((k) => compareSelection.has(k.id)).map(toKitForComparison)` (linha 543), ou seja, kits reais da biblioteca do usuário selecionados na tela, não mock. Não há `mock`/`MOCK` no componente de comparação.
