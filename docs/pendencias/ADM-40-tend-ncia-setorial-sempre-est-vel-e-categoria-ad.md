# ADM-40 — Tendência setorial sempre "estável" e categoria adivinhada pelo nome

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o setor nunca mostra produto "em alta" ou "em queda" com dado real.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

comparar janelas (90 dias atuais × 90 anteriores) e usar a categoria real do produto.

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

## Remedição 2026-12-17 (verificação própria)

Janela anterior e categoria real implementadas.

- `supabase/migrations/20261130120000_adm40_industry_trend_window.sql` expoe `previous_quantity` (janela anterior);
- `src/hooks/bi/useIndustryTrends.ts:89` `computeTrend(total, previous)` com deadband de 10%; `:57` `MIN_SECTOR_COMPANIES = 3`; `:48` `dataStatus: "insufficient"` quando a amostra nao fecha;
- categoria resolvida por `resolveBICategory` (`src/lib/bi/categoryResolver.ts`, importado em `useIndustryTrends.ts:12`), sem regex local duplicada.

Medicao: `git grep`/`git ls-tree` contra `origin/main` (88742ea9c); os caminhos acima existem e sao consumidos pelo fluxo. O `o_que_falta` original contava apenas arquivos, nao o uso — por isso o item ficou `PARCIAL` por inercia.
