# ADM-38 — "Criar orçamento com sugestões" perde cliente e itens

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

CONFIRMADO em `main`. `quote-url-prefill.ts` reconhece `productIds`+`clientId`; `useQuoteUrlPrefill.ts`
aplica o cliente mesmo sem itens e resolve cada `productId` contra o catálogo real via
`fetchPromobrindProductById` (`@/lib/external-db`) — não é mock nem placeholder.
`tests/hooks/quote/quote-url-prefill-bi.test.ts` → 3/3 passam.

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
- FECHADO em 09/12/2026: fix já em `main`, ficha não refletia; teste confirmado passando.
