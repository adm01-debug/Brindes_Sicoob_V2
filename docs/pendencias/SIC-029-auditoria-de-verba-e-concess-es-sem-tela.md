# SIC-029 — Auditoria de verba e concessões sem tela

- Origem: 3. Verba/orçamento por PA e competência (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: divergências entre verba registrada e pedidos ficam invisíveis.

## Estado real conferido

RESOLVIDO quanto ao pedido original do doc ('ligar a tela à rota e consumir as views com escopo'). budgetService.listBudgetAudit consome a view sicoob_budget_audit (confirmada em produção) com RLS por papel (security_invoker); BudgetAuditCard.tsx está em GestorAuditPage.tsx, roteada em /gestor/auditoria, ao lado do histórico de ações (concessões/decisões).

## O que falta (auditoria)

nada quanto ao pedido original. Nota de auditoria posterior (11/29) aponta um consumidor adicional possível (v_full_scope_grants) que hoje só é lido em telas de segurança de chaves admin, fora do escopo literal deste item.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/services/sicoob/budgetService.ts:60-72 (listBudgetAudit) lê a view sicoob_budget_audit (security_invoker, confirmada como view existente em produção via MCP). src/components/sicoob/BudgetAuditCard.tsx consome esse serviço e é renderizado em src/pages/sicoob/GestorAuditPage.tsx:20,203, rota '/gestor/auditoria' registrada em src/routes/config/sicoob-rbac.ts:26. A mesma página também lista o 'Histórico de Ações' (admin_audit_log, concessões/decisões) em GestorAuditPage.tsx:180-200.
