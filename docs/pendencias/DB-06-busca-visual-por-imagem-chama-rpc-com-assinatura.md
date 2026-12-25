# DB-06 — Busca visual por imagem chama RPC com assinatura inexistente

- Origem: Catálogo (Banco e migrations)
- Status auditoria: RESOLVIDO (06/12/2026) | Prioridade: P2 | Esforco: P
- Impacto no negocio: a busca de produto por foto, recurso de diferenciação comercial, nunca devolve resultado.

## Estado real conferido

RESOLVIDO em 06/12/2026. A causa era a assinatura: `supabase/functions/visual-search/index.ts` chamava
`search_products_semantic({ search_query, max_results })`, e a função em produção é
`search_products_semantic(_query text, _products jsonb, _limit integer)` (medido por
`pg_get_function_identity_arguments`). O RPC devolvia erro e o `throw new Error("Search failed: ...")`
abortava a requisição ANTES do fallback por ILIKE — a busca por foto nunca devolvia resultado.

## O que falta (auditoria)

Nada. Os candidatos do catálogo externo agora viajam em `_products`
(`supabase/functions/visual-search/rerank.ts`), o re-rank acontece no banco oficial e a falha do RPC
degrada para a ordem do catálogo em vez de derrubar a busca.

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

- RESOLVIDO — `supabase/functions/visual-search/rerank.ts` (novo) e `index.ts`; coberto por
  `tests/edge-functions/visual-search-rerank.test.ts`. A função está na allowlist de
  `deploy-sicoob-functions.yml:138`, então a correção chega a produção na próxima publicação.

## Revisao de 23/12/2026

- **PRONTO.** Conferido no codigo; nada a fazer.
