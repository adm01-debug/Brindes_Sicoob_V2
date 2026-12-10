# FE-060 — Coleção → Orçamento abre o construtor vazio

- Origem: 6. Favoritos e coleções (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. `CollectionDetailPage.tsx:137-138,183-184` navega para `/orcamentos/novo` com
`{ fromCollection, clientId, clientName, preloadProducts }`; `useQuoteInitialization.ts` ("7. Pre-fill
from collection", linhas 456-470) lê esse estado e pré-carrega **cliente e itens**, com toast de
confirmação. Ponta a ponta, sem mock.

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
- FECHADO em 09/12/2026: fluxo completo já em `main`, ficha não refletia.
