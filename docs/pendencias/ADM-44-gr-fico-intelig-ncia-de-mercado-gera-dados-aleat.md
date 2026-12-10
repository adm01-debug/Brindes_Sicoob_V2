# ADM-44 — Gráfico "Inteligência de Mercado" gera dados aleatórios sem histórico

- Origem: Inteligência Comercial (`/inteligencia-comercial`) e Tendências (`/tendencias`) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: KPIs de demanda ("Mercado Aquecido 🚀") podem ser pura aleatoriedade.

## Estado real conferido

RESOLVIDO: `MarketIntelligenceChart.tsx` não gera mais série aleatória (zero ocorrências de `Math.random`); usa estado vazio (`EmptyCard`) quando não há dado real, e erro (`ErrorCard`) quando a consulta falha. Commit 01aae225b (#766).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/intelligence/MarketIntelligenceChart.tsx não contém mais nenhuma chamada a Math.random (grep -c = 0). Fluxo atual: isLoading→LoadingCard, error&&!hasRealData→ErrorCard, !hasRealData→EmptyCard, e só com dado real renderiza MarketChartReady (dados vêm de useMarketChartModel). Commit de referência 01aae225b (#766): 'as funcoes de mock nao existem e os estados vazio/erro ocupam o lugar'.
