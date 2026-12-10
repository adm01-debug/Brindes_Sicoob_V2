# SIC-063 — Delegação de aprovação inacessível ao titular pela UI

- Origem: 7. Aprovação (interna e link público) (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: um gestor de férias não consegue delegar e as aprovações param.

## Estado real conferido

RESOLVIDO - rota /gestor/delegacoes (src/routes/config/sicoob-rbac.ts:22) restrita a MANAGERS = ['dev','supervisor','gestor_compras','comprador_singular'] em src/lib/access/role-policy.ts:24, com entrada de menu em SidebarReorganized.tsx:105-106. A página GestorDelegationsPage.tsx renderiza ApprovalDelegationsTab (usa approvalDelegationService.ts sobre sicoob_approval_delegations). Entregue na PR #771 (2026-12-07).

## O que falta (auditoria)

nada para o escopo desta ficha (gestor_compras/comprador_singular). Gap separado, fora do texto original: gerente_pa pode delegar pela RPC mas não tem entrada de rota/menu.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): RESOLVIDO no escopo da ficha. Rota /gestor/delegacoes (src/routes/config/sicoob-rbac.ts:22, componente GestorDelegationsPage) é restrita a MANAGERS = ['dev','supervisor','gestor_compras','comprador_singular'] (src/lib/access/role-policy.ts:24), com entrada de menu 'Delegações de aprovação' em src/components/layout/SidebarReorganized.tsx:105-106. GestorDelegationsPage.tsx renderiza ApprovalDelegationsTab, que usa approvalDelegationService.ts (CRUD sobre sicoob_approval_delegations). Entregue na PR #771 (mesmo commit grande de 2026-12-07 que também atualizou a auditoria de pendências). Observação fora do escopo desta ficha: a RPC também aceita gerente_pa, mas a rota/menu não incluem esse papel — não é o gap descrito aqui, que fala só de gestor_compras/comprador_singular.
