# ADM-45 — Segmentação, Top clientes, Oportunidades e Tendência de receita não ligados

- Origem: Inteligência Comercial (`/inteligencia-comercial`) e Tendências (`/tendencias`) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: perde-se "quais produtos têm muito orçamento e pouco pedido" (oportunidade) e "quem são os maiores clientes".

## Estado real conferido

Os 4 blocos que faltavam já estão montados em CommercialIntelligencePage.tsx: SegmentAnalysis e TopClients lado a lado (linhas 183-184), OpportunitiesCard (linha 189) e RevenueTrendChart (linhas 172-179). PR #540 (29/11/2026) ligou segmentação/top clientes/oportunidades; PR #541 e o commit d5c5e9b (01-07/12/2026) ligaram a tendência de receita e exportação CSV dos mesmos blocos.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/pages/CommercialIntelligencePage.tsx importa e renderiza SegmentAnalysis (linha 183), TopClients (184), OpportunitiesCard (189) e RevenueTrendChart (173-178). git log mostra PR #540 'feat: liga segmentacao, top clientes e oportunidades na Inteligencia Comercial (ADM-45)' (commit 62b3dc2, 29/11/2026) e PR #541/#771 adicionando RevenueTrendChart (commits b80dc20 01/12 e d5c5e9b 07/12) — todos posteriores à data do doc (20/11/2026).
