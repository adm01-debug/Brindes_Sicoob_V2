# PLB-22 — Reordenar itens do kit por botões

- Origem: Kits (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO — botões ligados ao estado real | Prioridade: P3 | Esforco: P
- Impacto no negocio: barreira de acessibilidade para quem não arrasta.

## Estado real conferido

**RESOLVIDO.** `src/components/kit-builder/SelectedItemsBadges.tsx:30-62` define `ReorderButtons`: dois botoes
com `aria-label` dinamico ("Mover <item> para cima/baixo"), desabilitados nas pontas (`index === 0` e
`index >= total - 1`). A cadeia vai ate o estado de verdade: `KitBuilderPage.tsx:591` passa
`onReorder={reorderItems}`, que e `useKitBuilder.ts:341`. Quem nao arrasta reordena por botao, como o
criterio WCAG 2.2 2.5.7 pede.

## O que falta (auditoria)

alternativa por botões, exigida pelo critério WCAG 2.2 2.5.7.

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
