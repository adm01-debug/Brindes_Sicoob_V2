# EDG-07 — Funções que leem `products` local (inexistente) e `price_history` não alimentado

- Origem: Catálogo / bridge (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: "avise-me quando baixar o preço" de favoritos, coleções e comparações não funciona; busca visual perde o plano B.

## Estado real conferido

`comparison-price-watcher/index.ts` lê preços do catálogo externo via `getReadOnlyCatalogClient()` e alimenta `price_history` (um ponto por produto por dia). O agendamento (EDG-41) está ativo em produção: cron job `sicoob-price-watchers` (40 5 * * *) chama `dispatch_sicoob_price_watchers()`, que dispara `comparison-price-watcher`, `favorites-watcher` e `collections-watcher` via `net.http_post` (confirmado por query direta ao banco de produção). `price_history` está vazio hoje só porque `user_comparisons` está vazio (nenhum usuário comparou produtos ainda) — não é falha do pipeline.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/functions/comparison-price-watcher/index.ts:13,75-106 lê preços do catálogo externo via getReadOnlyCatalogClient() (createReadOnlyCatalogFetch) e grava em price_history (insert linha 103). Migration supabase/migrations/20261201220000_agenda_watchers_de_preco.sql cria dispatch_sicoob_price_watchers() que dispara comparison-price-watcher, favorites-watcher e collections-watcher. Confirmado AO VIVO em produção via MCP: `SELECT jobname,schedule,command FROM cron.job` retorna `sicoob-price-watchers | 40 5 * * * | SELECT public.dispatch_sicoob_price_watchers();`, e pg_get_functiondef confirma que a função chama os 3 edges na ordem correta. price_history está vazio (0 linhas) só porque user_comparisons também está vazio (0 linhas) em produção — pipeline correto, sem uso ainda, não é bug.
