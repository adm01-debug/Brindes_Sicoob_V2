# ADM-10 — Dashboard Executivo e metas de vendas desligados

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: a diretoria não acompanha meta × realizado no portal.

## Estado real conferido

Rota e menu existem (admin.ts:117-119; SidebarReorganized.tsx:382). AdminBusinessDashboardPage.tsx:98-106 ja consome `ConversionFunnel`, `QuotesFunnelChart`, `GoalTracker` e `SalesGoalsCard` (o comentario no codigo confirma que a meta por periodo foi conectada). `GestorMetasPage` (rota `/gestor/metas`, menu 'Metas de Vendas') permite definir a meta mensal.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Rota `/admin/business` -> AdminBusinessDashboardPage (admin.ts:117-119), item de menu 'Dashboard executivo' (SidebarReorganized.tsx:382). A pagina (112 linhas) monta `ConversionFunnel`, `QuotesFunnelChart`, `OrdersHeatmap`, `GoalTracker` e `SalesGoalsCard` (linhas 98-106), com o comentario explicito 'ADM-10: metas por periodo (semanal/trimestral) estavam prontas e sem consumidor' ao lado do `SalesGoalsCard` ja consumido. Existe tambem `/gestor/metas` -> GestorMetasPage (sicoob-rbac.ts:24) para definir a meta mensal, com item de menu 'Metas de Vendas' (SidebarReorganized.tsx:115-119).
