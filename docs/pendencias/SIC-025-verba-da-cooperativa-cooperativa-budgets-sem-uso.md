# SIC-025 — Verba da cooperativa (cooperativa_budgets) sem uso

- Origem: 3. Verba/orçamento por PA e competência (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: a Singular não tem teto consolidado; a soma dos PAs pode passar do orçamento da cooperativa.

## Estado real conferido

RESOLVIDO. A migration 20261126170000_cooperativa_budget_ceiling.sql (aplicada em produção) cria três triggers que impõem o teto: a soma das verbas de PA não passa do orçamento da cooperativa, o teto da cooperativa não cai abaixo do já distribuído, e transferência de PA respeita o teto. A tela existe: CooperativaCeilingCard.tsx em GestorBudgetsPage.tsx, rota /gestor/verbas.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/migrations/20261126170000_cooperativa_budget_ceiling.sql cria trg_pa_budget_respects_cooperativa_ceiling, trg_cooperativa_budget_not_below_distributed e trg_pa_transfer_respects_cooperativa_ceiling (teto da cooperativa valendo no banco). src/services/sicoob/cooperativaBudgetService.ts e src/components/sicoob/CooperativaCeilingCard.tsx (usado em src/pages/sicoob/GestorBudgetsPage.tsx:2,22-23, rota registrada em src/routes/config/sicoob-rbac.ts:23 '/gestor/verbas'). Confirmado em produção via MCP: migration 20261126170000 está em supabase_migrations.schema_migrations.
