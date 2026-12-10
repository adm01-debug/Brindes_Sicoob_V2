# FE-143 — Metas de vendas prontas e não exibidas

- Origem: 14. Tendências, inteligência e BI (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o vendedor não acompanha a meta do mês dentro do portal.

## Estado real conferido

MonthlyGoalCard está renderizado no dashboard do vendedor (SellerDashboardPage.tsx:215), rota /vendedor/dashboard (sicoob-rbac.ts:29). O vendedor já acompanha a meta do mês dentro do portal.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): MonthlyGoalCard está importado e renderizado em src/pages/sicoob/vendedor/SellerDashboardPage.tsx (linhas 16 e 215), na rota /vendedor/dashboard registrada em src/routes/config/sicoob-rbac.ts:29. É exatamente o pedido do doc ('colocar o card no dashboard do vendedor').
