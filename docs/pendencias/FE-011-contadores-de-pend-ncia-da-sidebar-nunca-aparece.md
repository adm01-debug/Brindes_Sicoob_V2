# FE-011 — Contadores de pendência da sidebar nunca aparecem

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: gestor e supervisor nao veem quantas aprovacoes estao esperando.

## Estado real conferido

IMPLEMENTADO (2026-12-22).

- `src/components/layout/SidebarReorganized.tsx`: criado o item de menu "Aprovações Singular" no grupo `quotes`, com href `/orcamentos?status=pending_singular_approval` (a `QuotesListPage` le `status` dos search params e os chips ja incluem esse status) e `allowedRoles: ['dev', 'gestor_compras', 'comprador_singular']`.
- O contador `pending-pac-requests-count` (orçamentos em `pending_singular_approval`) agora e aplicado nesse item, via `withItemBadge(group, '/orcamentos?status=pending_singular_approval', pacRequests)`, em vez de `/gestor/orcamentos` (Gestao Singular). O contador de aprovacoes de desconto continua em `/admin/usuarios?tab=discounts`.
- `hasRouteAccess('/orcamentos?status=...')` nao e bloqueado (`canAccessSicoobPath` ignora a query e `/orcamentos` nao esta em `SICOOB_ROUTE_ACCESS`).

## O que faltava (auditoria)

usar o href correto e incluir o item "Aprovações Singular".

## Camadas afetadas

- `src/components/layout/SidebarReorganized.tsx`
- `tests/components/layout/SidebarReorganized.behavior.test.ts`

## Criterio de aceite

- o item "Aprovações Singular" existe no grupo de orcamentos, com o href filtrado e os papeis que aprovam.
- o badge com o numero de orcamentos `pending_singular_approval` aparece nesse item e nao em "Gestão Singular".
- coberto por teste em `tests/components/layout/SidebarReorganized.behavior.test.ts`.

## Estado final

IMPLEMENTADO e testado.