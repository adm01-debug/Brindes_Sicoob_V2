# FE-140 — Tendências abre com dados fictícios para todos

- Origem: 14. Tendências, inteligência e BI (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a área de "insights" mostra tendências inventadas a vendedores e gestores.

## Estado real conferido

O padrão já está invertido: dados reais por padrão, demo só com ?demo=1 (is-demo-mode.ts:9-12, TrendsPage.tsx). Validei em produção via supabase_db_query que as tabelas reais usadas pela consulta (product_views, search_analytics) existem e respondem — product_views com 73 linhas, última em 31/10/2026.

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

## Correcao da evidencia — 18/12/2026

O fechamento de 10/12 afirmou que "as consultas reais funcionam" tendo medido `product_views`
(73 linhas) e so conferido que `search_analytics` "responde sem erro de schema". **Contei as linhas:
`search_analytics` tinha ZERO, nunca escrita** (`product_views` hoje tem 77, ultima em 14/12). A
consulta respondia porque a tabela existe; ela so nao tinha dado nenhum.

Causa medida: `useProductAnalytics` exporta `trackProductView` (ligado em varias telas) e
`trackSearch`, mas `trackSearch` so era chamado em `src/components/search/AdvancedSearch.tsx:114`,
montado unicamente na rota `/busca-avancada` (`src/routes/config/tools.ts:54`). A busca principal do
catalogo (`SmartSearchInput` em `src/components/catalog/CatalogHeader.tsx:170,173` e
`src/pages/FiltersPage.tsx`) nunca registrava. Seis indices, a RLS, tres paineis
(`unmet-demand-query.ts`, `ConversionFunnel.tsx`, `trends-queries.ts`) e a edge `trends-insights`
liam uma tabela permanentemente vazia — o painel de demanda nao atendida nunca mostrou nada, e nao
por falta de demanda.

Ligado nesta entrega: `src/hooks/useSearchTelemetry.ts` novo, chamado em `FiltersPage`, registrando
so quando a contagem e confiavel (catalogo carregado e filtro aplicado) — registrar antes gravaria
"0 resultados" falso, que e exatamente o sinal que `idx_search_analytics_zero_results` existe para
achar. Travado por `tests/hooks/useSearchTelemetry.test.ts` (11 casos; tirando a guarda de
carregamento, 3 quebram).

O veredito de 10/12 sobre o modo demo continua valido: dado real por padrao, demo so com `?demo=1`.

## Criterio de aceite

- Tendencias abre com dado real por padrao. ✅ 10/12
- `search_analytics` recebe as buscas do catalogo. ✅ 18/12, coberto por teste

## Estado final

- NAO INICIADO
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): isDemoMode() só retorna true com ?demo=1|true na URL (src/pages/trends/is-demo-mode.ts:9-12); sem o parâmetro, useTrendQueries chama loadTrendsActivity, que consulta search_analytics e product_views direto no Supabase (src/pages/trends/trends-queries.ts:110-147), e o mock só é buscado se controls.demo (TrendsPage.tsx:257-262). Validei a parte que o doc marcou como não executada ('consultas reais em produção'): rodei supabase_db_query no projeto oficial e product_views tem 73 linhas reais (última em 2026-10-31) e search_analytics responde sem erro de schema — as consultas reais funcionam.
