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

## Criterio de aceite

- 

## Estado final

- NAO INICIADO
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): isDemoMode() só retorna true com ?demo=1|true na URL (src/pages/trends/is-demo-mode.ts:9-12); sem o parâmetro, useTrendQueries chama loadTrendsActivity, que consulta search_analytics e product_views direto no Supabase (src/pages/trends/trends-queries.ts:110-147), e o mock só é buscado se controls.demo (TrendsPage.tsx:257-262). Validei a parte que o doc marcou como não executada ('consultas reais em produção'): rodei supabase_db_query no projeto oficial e product_views tem 73 linhas reais (última em 2026-10-31) e search_analytics responde sem erro de schema — as consultas reais funcionam.
