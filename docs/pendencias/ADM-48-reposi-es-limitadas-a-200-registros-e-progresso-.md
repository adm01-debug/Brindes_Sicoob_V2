# ADM-48 — Reposições limitadas a 200 registros e progresso fictício

- Origem: Estoque e reposição (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: reposições além das 200 primeiras não aparecem.

## Estado real conferido

useReplenishments.ts expõe hasMore, loadMore e loadedCount (linhas 255-282) com paginação real via useQueries; o commit 80058ab remove o useLoadingProgress que inventava porcentagem com Math.random.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): PR #544 'fix: paginacao real e progresso honesto nas reposicoes (ADM-48)' (commit 80058ab, 29/11/2026). src/hooks/useReplenishments.ts:255-282 implementa hasMore/loadMore/loadedCount com useQueries por página (linha 303), removendo o Math.random de progresso fictício citado no commit.
