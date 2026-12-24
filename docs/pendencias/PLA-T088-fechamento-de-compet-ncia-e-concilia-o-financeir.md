# PLA-T088 — Fechamento de competência e conciliação financeira

- Origem: Fase 9 — Logística, campanha e financeiro (Plano de encerramento (100 etapas))
- Status auditoria: PRONTO | Prioridade: P1 | Esforco: G
- Impacto no negocio: meses passados podem ser alterados sem controle; o financeiro não fecha o mês pelo portal.

## Estado real conferido

A maior parte existia; faltava a parte que faz o fechamento ser auditável. Mapa do que já estava de
pé e do que foi fechado agora:

| Peça | Onde | Estado |
|---|---|---|
| Virada de competência (mês fechado recusa lançamento) | `tg_pa_budget_entries_competencia_aberta` (`20261122120000_pa_budget_full_lifecycle.sql`) | já existia |
| Fechamento/reabertura da competência | `pa_budget_close_competence` (`20261212290000_...status_en.sql:154`) | já existia |
| Conciliação tripla (NF, pagamento, recebimento) | `sicoob_budget_close_blockers` (PLB-43) | já existia |
| Comparação agregado × livro | `pa_budget_reconcile` (`20261122120000_...:663`) | já existia |
| Tela de competência e conciliação | `BudgetCompetenceDialog.tsx`, `BudgetsTab.tsx`, `paBudgetCloseService.ts` | já existia |
| **Sobreposição de divergência auditada** | `admin_audit_log` via `pa_budget_close_competence` | **faltava — implementado** |
| **Justificativa obrigatória para sobrepor** | SQL (`22023`) + campo no diálogo | **faltava — implementado** |
| **Reabertura registrada** | `pa_budget.competencia_reaberta` em `admin_audit_log` | **faltava — implementado** |

O comentário da PLB-43 prometia "(auditado)" na sobreposição, mas `git grep p_ignorar_divergencias`
só encontrava as duas definições da função: nada era gravado. Um mês encerrado com conciliação
divergente ficava indistinguível de um mês encerrado limpo assim que a transação terminava.

## O que foi implementado

`supabase/migrations/20261224160000_pla_t088_trilha_da_sobreposicao_de_competencia.sql`

- `pa_budget_close_competence` ganha `p_motivo text DEFAULT NULL` e passa a gravar em `admin_audit_log`
  (tabela que já existia, com RLS de leitura para `admin`/`dev` — reaproveitada, não duplicada).
- Ações registradas: `pa_budget.competencia_fechada`, `pa_budget.competencia_fechada_com_sobreposicao`,
  `pa_budget.competencia_reaberta`. `new_data` guarda `ignorar_divergencias`, `motivo` e
  `bloqueios_ignorados` (o snapshot de `sicoob_budget_close_blockers` no momento da decisão).
- Sobrepor divergência sem justificativa agora falha com `22023` — no banco, não só na tela.
- O overload de 5 argumentos é removido para que nenhuma chamada caia na versão sem trilha.

`src/services/sicoob/paBudgetCloseService.ts` — `ChangeCompetenceInput.motivo`, enviado como `p_motivo`
quando preenchido (sem justificativa a chamada continua idêntica à anterior).

`src/components/admin/BudgetCompetenceDialog.tsx` — campo "Justificativa da sobreposição" aparece só
quando há divergência a sobrepor; o botão "Encerrar com divergência" fica desabilitado sem texto.

`tests/services/paBudgetCloseService.test.ts` — 2 casos novos (justificativa enviada com `trim`;
justificativa em branco não vira argumento).

## Limites conhecidos

- O estorno tardio continua impossível por desenho: `tg_pa_budget_entries_competencia_aberta` recusa
  qualquer `INSERT` em mês fechado, e `tg_pa_budget_entries_immutable` recusa `UPDATE`/`DELETE`. Para
  corrigir um mês fechado o caminho é reabrir (agora auditado), ajustar e fechar de novo — o que
  preserva a trilha em vez de abrir uma exceção que qualquer um usaria.
- Migration não aplicada em produção nesta sessão (sem credencial). O serviço já tolera a ausência
  (`PGRST202`) na leitura de bloqueios; a chamada de fechamento passará a exigir a nova assinatura
  depois de aplicada.

## Camadas afetadas

- Banco: `pa_budget_close_competence`, `admin_audit_log`
- Serviço: `src/services/sicoob/paBudgetCloseService.ts`
- UI: `src/components/admin/BudgetCompetenceDialog.tsx`
- Testes: `tests/services/paBudgetCloseService.test.ts`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Fechar mês com conciliação pendente é decisão humana, com nome e motivo registrados.

## Raio de impacto

- Quem encerra competência (admin, gestor de compras do PA). Nenhuma leitura muda; nenhuma permissão muda.

## Dependencias

- PLB-43 (conciliação tripla), PLB-29/PLB-32 (verba e lançamentos).

## Criterio de aceite

- [x] Sobreposição exige justificativa (banco + tela).
- [x] Fechamento, fechamento com sobreposição e reabertura deixam linha em `admin_audit_log`.
- [x] Bloqueios ignorados ficam congelados no registro.
- [ ] Verificação em produção — depende de aplicar a migration.

## Estado final

- PRONTO (código e testes); aplicação da migration pendente do dono.
