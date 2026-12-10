# PLB-14 — Tela de campanhas sem rota

- Origem: Campanhas, briefing e marca (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o administrador clica em "Campanhas" e recebe página inexistente.

## Estado real conferido

A rota `/admin/campanhas` esta registrada em `src/routes/config/admin.ts:77-80` e e renderizada dentro do guard `<AdminRoute />` em `src/App.tsx:140-144`, junto com as demais rotas administrativas. `AdminCampanhasPage.tsx` tem 399 linhas com formulario de campanha (`CampaignFormDialog`), filtros e listagem — nao e pagina vazia.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/routes/config/admin.ts:77-80 registra `defineRoute({ path: '/admin/campanhas', component: lazyWithRetry(() => import('@/pages/admin/AdminCampanhasPage')) })`. src/App.tsx:140-144 envolve todo `adminRoutes.map(...)` (inclusive essa rota) dentro de `<Route element={<AdminRoute />}>`, ou seja, com guard de admin aplicado. src/pages/admin/AdminCampanhasPage.tsx tem 399 linhas de implementacao real (nao e stub).
