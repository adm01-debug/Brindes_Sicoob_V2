# DOC-21 — Metas de vendas

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: sem acompanhamento de meta por vendedor dentro do portal.

## Estado real conferido

Tela de cadastro do gestor existe em src/pages/sicoob/GestorMetasPage.tsx, registrada em /gestor/metas (src/routes/config/sicoob-rbac.ts:24). O card de meta aparece tanto no dashboard do vendedor (SellerDashboardPage.tsx, rota /vendedor/dashboard, sicoob-rbac.ts:29) quanto no dashboard admin (AdminBusinessDashboardPage.tsx:106 via SalesGoalsCard). O doc ADM-10 já documenta essa mesma conclusão.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): Tela de cadastro do gestor existe em src/pages/sicoob/GestorMetasPage.tsx, registrada em /gestor/metas (src/routes/config/sicoob-rbac.ts:24). O card de meta aparece tanto no dashboard do vendedor (SellerDashboardPage.tsx, rota /vendedor/dashboard, sicoob-rbac.ts:29) quanto no dashboard admin (AdminBusinessDashboardPage.tsx:106 via SalesGoalsCard). O doc ADM-10 já documenta essa mesma conclusão.
