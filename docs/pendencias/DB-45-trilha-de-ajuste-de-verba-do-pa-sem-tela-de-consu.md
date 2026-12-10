# DB-45 — Trilha de ajuste de verba do PA (SIC-021) sem tela de consulta

- Origem: Auditoria direta de banco (achado em 10/12/2026, fora do índice histórico de 685 itens)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P

## Estado real conferido

A migration `20261207390000_sic021_verba_pa_trilha_por_trigger.sql` criou `pa_budget_adjustments`
(trigger `registrar_ajuste_verba_pa`, SECURITY DEFINER) para registrar toda mudança de
`verba_total`/`limite_alcada`/`observacoes`/criação em `pa_budgets`: `pa_id`, `ano`, `mes`, `campo`,
`valor_anterior`, `valor_novo`, `actor_id`, `observacoes`, `created_at`. A policy de SELECT segue quem já
pode ler a verba (`pa_budget_adjustments_select`), então o dado é lido sob RLS normal — só falta quem o
mostre. `grep -rl "pa_budget_adjustments" src/` não encontra nenhum arquivo: a tabela não aparece em
nenhuma tela. `AdminVerbasPage.tsx` e `BudgetsTab.tsx` (`src/pages/admin/AdminVerbasPage.tsx:168`,
`src/pages/admin/sicoob/tabs/BudgetsTab.tsx:125`) mostram e editam a verba atual, mas não o histórico de
quem mudou o quê.

## O que falta (auditoria)

Uma aba/expansão "Histórico de ajustes" em `AdminVerbasPage.tsx`/`BudgetsTab.tsx` (ou um dialog por PA,
no padrão de `BudgetEntriesDialog.tsx`) listando `pa_budget_adjustments` por `pa_id`: data, campo
alterado, valor anterior → novo, quem fez (`actor_id` → nome via `profiles`), observação.

## Camadas afetadas

- Front: `src/pages/admin/AdminVerbasPage.tsx`, `src/pages/admin/sicoob/tabs/BudgetsTab.tsx`, ou novo
  componente irmão de `BudgetEntriesDialog.tsx`.
- Backend: nenhuma mudança — tabela, trigger e policy já existem e já gravam a cada ajuste.

## Regras de negocio

- Só-leitura; a trilha nasce exclusivamente no trigger, nunca por insert direto do app
  (`pa_budget_adjustments_select` é a única policy, não há policy de insert para `authenticated`).

## Raio de impacto

- Hoje uma disputa sobre "quem subiu a verba do PA X em outubro" só se resolve com SQL direto —
  justamente o cenário que SIC-021 corrigiu no banco (porta dos fundos fechada, trilha garantida) mas
  que o negócio ainda não consegue ver.

## Dependencias

- Nenhuma — dado já existe e já é populado desde 07/12/2026.

## Criterio de aceite

- Gestor/admin com acesso à verba de um PA consegue ver, na própria tela de verbas, quem alterou
  `verba_total`/`limite_alcada` daquele PA, quando, e o valor anterior.

## Estado final

- NAO INICIADO
- **RESOLVIDO em 10/12/2026 (PR #848, merged):** `BudgetEntriesDialog` ganhou a aba "Ajustes de verba",
  escopada por `pa_id`/`ano`/`mes`, listando `pa_budget_adjustments` com campo alterado, valor
  anterior → novo e quem fez (resolvido via `profiles.full_name`). `types.ts` também ganhou o bloco de
  tipos da tabela, que nunca tinha sido gerado desde a migration de 07/12. 12/12 testes novos/afetados
  passam; typecheck e lint baseline sem regressão.
