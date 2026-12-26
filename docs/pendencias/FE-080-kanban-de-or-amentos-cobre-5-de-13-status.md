# FE-080 — Kanban de orçamentos cobre 5 de 13 status

- Origem: 8. Orçamentos (Frontend núcleo)
- Status auditoria: RESOLVIDO — 13 colunas, rotulos centralizados | Prioridade: P2 | Esforco: P
- Impacto no negocio: as propostas em aprovação de alçada ou da singular ficam invisíveis no quadro.

## Estado real conferido

**RESOLVIDO — o quadro cobre os 13 status.** `src/components/quotes/QuoteKanbanBoard.tsx:58-72` lista
`KANBAN_STATUSES` com todos, inclusive os dois fluxos que a auditoria apontava como invisiveis:
`pending_approval`, `pending_singular_approval` e `approved_singular` (mais `rejected_singular`). Os rotulos
vem de `QUOTE_STATUS_CONFIG` (`src/lib/quote-status-config.ts`), nao de texto solto por coluna, entao um
status novo nao pode aparecer sem nome. O tipo e derivado da propria lista (`type KanbanStatus =
(typeof KANBAN_STATUSES)[number]`), sem tipo obsoleto paralelo.

`KANBAN_DROP_STATUSES` (`:78`) limita de proposito o arrasto a 5 colunas: as demais sao resultado de decisao
do cliente, da alcada ou de rotina do banco, e ficam em leitura — `assert_quote_transition` valida no banco.
Isso e regra de negocio, nao lacuna.

## O que falta (auditoria)

**Nada.**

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
