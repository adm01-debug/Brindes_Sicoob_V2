# FE-141 — Inteligência Comercial: oportunidades e tendência de receita sem tela

- Origem: 14. Tendências, inteligência e BI (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a principal pergunta comercial ("onde estou perdendo venda?") fica sem resposta na tela.

## Estado real conferido

Os dois cards pedidos pelo doc existem e estão ligados na página: OpportunitiesCard (CommercialIntelligencePage.tsx:189) e RevenueTrendChart (linha 173), na rota /inteligencia-comercial. Entregue no PR #540 (commit 62b3dc200, ADM-45).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): OpportunitiesCard e RevenueTrendChart estão importados e renderizados em src/pages/CommercialIntelligencePage.tsx (linhas 16, 173 e 189), na rota /inteligencia-comercial registrada em src/routes/config/products.ts:66-67. Entregue no commit 62b3dc200 (PR #540, 'feat: liga segmentacao, top clientes e oportunidades na Inteligencia Comercial (ADM-45)').
