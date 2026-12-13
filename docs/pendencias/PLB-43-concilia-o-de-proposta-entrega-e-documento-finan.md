# PLB-43 — Conciliação de proposta, entrega e documento financeiro

- Origem: Pedido e execução (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: G
- Impacto no negocio: a cooperativa pode pagar por itens que não recebeu.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

conciliação tripla, recebimento parcial sem presumir quitação e bloqueio de encerramento com divergência.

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

### Estado real conferido em 2026-12-15 (producao)

- **RESOLVIDO** — a conciliacao tripla existe no banco, na regra de fechamento e na tela.
- Medido em producao (15/12/2026): a view `public.sicoob_order_settlement_audit` existe (`relkind='v'`) e compara, por pedido, valor faturado, valor pago e recebimento fisico; a RPC `public.sicoob_budget_close_blockers` existe e devolve os motivos que impedem fechar; `pa_budget_close_competence` tem `p_ignorar_divergencias boolean DEFAULT false` (assinatura medida: `p_pa_id uuid, p_ano integer, p_mes integer, p_fechar boolean, p_ignorar_divergencias boolean`).
- Regras: `20261212240000_plb43_conciliacao_tripla.sql:79-91` classifica `parcial` e so marca `quitado` quando documento, pagamento e recebimento fecham; `:128-132` gera o bloqueio `recebimento_parcial_sem_quitacao`; o fechamento recusa competencia com divergencia e o override fica auditado.
- UI: `src/lib/sicoob/budgetCloseBlockers.ts` (rotulos dos bloqueios), `src/components/sicoob/SettlementAuditCard.tsx`, `src/pages/admin/sicoob/SicoobApprovalReconciliationPage.tsx`, `src/components/admin/BudgetCompetenceDialog.tsx`.
