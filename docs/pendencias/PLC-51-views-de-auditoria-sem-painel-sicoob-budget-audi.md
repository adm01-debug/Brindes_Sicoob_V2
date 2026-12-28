# PLC-51 — Views de auditoria sem painel (`sicoob_budget_audit`, `v_full_scope_grants`)

- Origem: F. Funcionalidades órfãs, stubs e decisões de escopo (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: divergências entre a verba registrada e a gasta não aparecem para ninguém.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

cards em `src/pages/admin/AuditEvidenceDashboard.tsx` (reconciliação de verba por PA e concessões de escopo total).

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

## Estado final

- **IMPLEMENTADO (23/12/2026).** As duas views ganharam painel em
  `src/pages/admin/AuditEvidenceDashboard.tsx`, como duas abas novas ao lado de "Matriz de Evidências"
  e "Timeline de Segurança (RLS)".

| View | Painel | O que mostra |
|---|---|---|
| `sicoob_budget_audit` | `<BudgetAuditPanel />` | Reconciliação por PA e competência: verba total, verba gravada em `pa_budgets`, soma dos pedidos Sicoob que consomem verba, e a divergência. Linhas com diferença > R$ 0,01 ficam destacadas em vermelho, e um card soma a discrepância total. |
| `v_full_scope_grants` | `<FullScopeGrantsPanel />` | Quem recebeu chave MCP com escopo `*`, quando, qual operação, prefixo da chave, expiração e a justificativa registrada no step-up. |

Detalhes de implementação:

- Ambas as views já existem e sao `security_invoker = on` (`20260425212807...sql:110`,
  `20261126130000_fix_sicoob_budget_audit_consuming_statuses.sql:14`), entao a RLS da tabela base vale para
  a consulta do painel — nao ha vazamento por view.
- A consulta nao usa `select *`: pede so as colunas exibidas, para nao arrastar `metadata` inteiro no caso
  das concessoes.
- Estados cobridos: carregando, erro (mensagem vermelha) e vazio (texto explicando). Nenhum dos dois
  paineis falha em silencio.

Verificacao executada:

- `npx tsc --noEmit -p tsconfig.json` -> **0 erros** no projeto.
- `node scripts/db/check-runtime-refs.mjs` -> **0 referencias quebradas fora da allowlist** (as views sao
  reconhecidas como existentes; nenhuma entrada nova na allowlist).
- Nenhuma migration nova foi necessaria: as views ja estavam no banco e no `TARGETS` do aplicador.
