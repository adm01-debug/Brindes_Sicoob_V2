# PLA-T056 — Verba na aprovação (servidor e exceção)

- Origem: Fase 6 — Governança entre cooperativas, catálogo e verba (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
- Impacto no negocio: orçamentos acima da verba podem ser aprovados e só falham na hora do pedido.

## Estado real conferido

Medido em produção (`cfmzkthhgliqelozlmwu`, leitura) em 18/12/2026. Era pior do que "NAO IMPLEMENTADO":
**existia um gate e ele não validava nada.**

- O gatilho ativo é `zzzz_quote_respects_pa_alcada` → `public.quote_respects_pa_alcada()`
  (`BEFORE INSERT OR UPDATE OF total, status ON public.quotes`, último a rodar).
- Ele resolvia o PA com `SELECT p.pa_id FROM public.profiles p WHERE p.id = v_seller`, mas
  `quotes.seller_id` **é o id do usuário autenticado** — `enforce_seller_id_owner` faz
  `NEW.seller_id := auth.uid()` — e isso casa com `profiles.user_id`, não com `profiles.id`, que é coluna
  própria com `default gen_random_uuid()`. Medido: **12 dos 14 perfis têm `id <> user_id`, e os 3 perfis com
  `pa_id` têm TODOS `id <> user_id`**. Logo `v_pa_id` saía NULL e a função devolvia `NEW` sem validar:
  o teto de alçada estava inerte para 100% dos usuários de PA.
- Nem esse gatilho nem nenhum outro olhava a **verba mensal** — só `limite_alcada`, que é teto por
  transação. A soma do mês só era conferida no navegador
  (`src/hooks/useQuoteBuilderState.ts:238-248`).
- A função `tg_quote_respects_pa_alcada` (versão que resolvia o PA por `quotes.pa_id`) ainda existe no banco
  **sem gatilho nenhum**: foi desligada de propósito pela unificação de 13/12
  (`20261213160000_sic026_unificar_alcada_do_orcamento.sql`) e recriada sem gatilho pela migration de fuso
  de 18/12. Não é trabalho a recuperar — a decisão registrada é manter um gatilho só.

### Prova em Postgres descartável (16.15), 8 cenários

`scripts/qa/simular-verba-mensal-do-pa-no-orcamento.sql`. Verba do mês: planejada R$ 10.000, nada ocupado,
alçada por transação R$ 6.000.

| # | Cenário | Função da `main` | Com `20261219040000` |
|---|---|---|---|
| 1 | orçamento de 5.000 | gravado | gravado |
| 2 | **segundo orçamento de 6.000 (soma 11.000)** | **gravado** | recusado |
| 3 | segundo orçamento de 5.000 (soma 10.000) | gravado | gravado |
| 4 | **orçamento de 7.000, acima da alçada de 6.000** | **gravado** | recusado |
| 5 | **PA vindo do perfil, orçamento sem `pa_id`** | **gravado** | recusado |
| 6 | rascunho de 99.000 | gravado | gravado |
| 7 | vendedor sem PA | gravado | gravado |
| 8 | **PA sem verba configurada na competência** | **gravado** | recusado |

O cenário 4 é a prova direta de que o gate era decorativo: nem o teto por transação, que a ficha dava como
pronto, era aplicado.

## O que falta (auditoria)

1. **Navegador conta a verba pela fórmula superada** (**não corrigido aqui**):
   `useQuoteBuilderState.validateMonthlyBudget` usa `verba_total - verba_consumida`, ignorando
   `verba_reservada` e `verba_comprometida` — a conta que o próprio `AGENTS.md` proíbe
   ("liberaria a mesma verba duas vezes"). O canônico é `readPaBudgetAmounts`
   (`src/lib/sicoob/paBudgetState.ts:41-55`). **Não toquei porque a PR #1105 está aberta nesse mesmo
   arquivo** (`src/hooks/useQuoteBuilderState.ts`) e a regra do repo manda parar e avisar o dono.
   Efeito hoje: a tela pode dizer que há saldo enquanto o servidor recusa — a recusa está certa, a
   mensagem da tela é que mente.
2. **Reserva de verba no momento da aprovação** (desenho, não bug): hoje a verba só é ocupada quando o
   orçamento vira pedido (`pa_budget_apply_state`). Esta correção cobre o buraco contando os orçamentos
   em aberto do PA na competência (`em_voo`), o que impede a dupla alocação sem inventar um novo ledger.
   Reserva de verdade (escrever em `verba_reservada` na aprovação, com regra de liberação quando o
   orçamento expira ou é rejeitado) é decisão de arquitetura: é dono.
3. **Exceção autorizada** já existe por outro caminho: `decide_limit_increase_request` (aumento de alçada).
   Não há exceção para estourar a verba mensal, e não inventei uma.
4. `public.check_budget_availability` também usa a fórmula antiga, mas **não é chamada pelo produto**
   (só aparece em `src/integrations/supabase/types.ts`, que é gerado). Deixei como está.

## Camadas afetadas

- Banco: `quote_respects_pa_alcada` (gatilho `zzzz_quote_respects_pa_alcada`) e o helper novo
  `pa_verba_estado_para_orcamento`.
- Front: `src/hooks/useQuoteBuilderState.ts` (item 1, bloqueado pela PR #1105).

## Regras de negocio

- Saldo livre = `planejada - reservada - comprometida - consumida`, com
  `planejada = verba_planejada` (ou `verba_total` quando ausente) — `docs/agentes/regras-dominio.md` e
  `src/lib/sicoob/paBudgetState.ts:41-55`.
- Compatibilidades deliberadas com o navegador: competência **sem linha** em `pa_budgets` é recusada (o
  front já recusa, com a mesma mensagem) e **verba planejada <= 0 não aplica teto mensal** (o front
  também libera, por `budget.verba_total <= 0`). As duas são escolha de compatibilidade, não de
  engenharia — se o dono quiser verba 0 como "nada pode ser gasto", é uma linha.

## Raio de impacto

- Toda gravação de orçamento de PA que entra no fluxo comercial
  (`pending`, `sent`, `pending_approval`, `pending_singular_approval`) e toda alteração de valor dentro
  dele. Rascunho e vendedor sem PA não são afetados. `postgres`, `supabase_admin`, `service_role` e
  `supabase_storage_admin` continuam com bypass, como antes.
- `public.quotes` tem **0 linhas** em produção (medido em 18/12/2026): nada é reinterpretado
  retroativamente.

## Dependencias

- `trg_quote_inherit_seller_scope` (de `20261218150000`, já aplicado) para `quotes.pa_id` chegar
  preenchido no INSERT.

## Criterio de aceite

- Os 8 cenários de `scripts/qa/simular-verba-mensal-do-pa-no-orcamento.sql` passando em Postgres
  descartável.
- `tests/migrations/pa-verba-mensal-no-gate-do-orcamento.test.ts` verde.

## Estado final

- PARCIAL — validação no servidor pronta (alçada por transação, verba mensal com os quatro estados e
  soma dos orçamentos em aberto). Falta a fórmula do navegador (item 1, travada pela PR #1105) e a
  decisão sobre reserva de verdade na aprovação (item 2).
