# FE-085 — "Editar" item no resumo do construtor sem ação

- Origem: 8. Orçamentos (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: clique morto no passo final do orçamento.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

abrir o item para edição (quantidade, cor, personalização).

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

- **PRONTO (conferido em codigo).** O "Editar" do resumo tem acao: `onClick` chama
  `setActiveItemIndex(index)`, que abre o item no editor
  (`QuoteBuilderSummaryColumn.tsx:175-176`). O botao carrega `aria-label="Editar"` e fica `disabled` quando
  o orcamento esta `readOnly` — sem clique morto e sem edicao indevida em orcamento travado.

