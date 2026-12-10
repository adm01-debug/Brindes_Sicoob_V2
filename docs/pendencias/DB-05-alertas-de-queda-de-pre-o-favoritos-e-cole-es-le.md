# DB-05 — Alertas de queda de preço (favoritos e coleções) leem tabela inexistente

- Origem: Catálogo (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o vendedor nunca é avisado quando um produto que ele favoritou ou colocou em coleção fica mais barato, e perde argumento de venda.

## Estado real conferido

favorites-watcher e collections-watcher leem o preço atual via getReadOnlyCatalogClient (catálogo externo somente leitura), não uma tabela inexistente; comparison-price-watcher alimenta price_history. A migration 20261201220000 agendou as três edges via pg_cron, resolvendo também a causa raiz documentada em EDG-41 (nenhum cron chamava essas edges).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/functions/favorites-watcher/index.ts:7,72,80 e supabase/functions/collections-watcher/index.ts:7,80,88 usam getReadOnlyCatalogClient().from('products') para ler preço do catálogo externo (não tabela inexistente); supabase/functions/comparison-price-watcher/index.ts faz o mesmo e grava price_history. supabase/migrations/20261201220000_agenda_watchers_de_preco.sql (01/12/2026, posterior ao doc de 20/11) cria dispatch_sicoob_price_watchers() e agenda via pg_cron (05:40 UTC diário) as três edges, citando EDG-41: 'o alerta de queda de preco em favoritos, colecoes e comparacoes nunca aconteceu' como causa medida — agora corrigida. As três edges estão na allowlist de deploy (.github/workflows/deploy-sicoob-functions.yml:84-86).
