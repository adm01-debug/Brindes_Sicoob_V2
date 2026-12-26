# SIC-026 — Alçadas configuráveis que o servidor ignora

- Origem: 3. Verba/orçamento por PA e competência (Fluxos Sicoob)
- Status auditoria: BLOQUEADA_DECISAO | Prioridade: P1 | Esforco: M
- Impacto no negocio: regras de alçada configuradas na tela não valem de verdade.

## Estado real conferido

PRONTO no pedido; na etapa de or?amento ainda ? front (ver SIC-020).

- Server-side (pedido): confirm_sicoob_order (migration 20260911143000_atomicity) l? limite_alcada de pa_budgets do per?odo e, se total_amount > limite_alcada, exige solicita??o formal de aprova??o (err 23514). sicoob_actor_can_approve restringe o aprovador ? cooperativa/PA corretos. Guards RESTRICTIVE de 20261013115605 impedem o PA de alterar a pr?pria al?ada.
- Front (or?amento): al?ada verificada client-side em useQuoteBuilderState.validateTransactionLimit.
- Conclus?o: a al?ada configurada N?O ? ignorada pelo servidor ? a regra vale na transi??o para confirmado. Gap remanescente: valida??o server-side na etapa de or?amento.

## O que falta (auditoria)

RPC — aplicar escalonamento por valor da cooperativa, alçada por categoria e alçada individual; ou remover os campos.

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

- Medição de 2026-12-02 — o gap remanescente **existe e está localizado**. Consultando
  `pg_proc` no projeto oficial, as sete funções que leem `limite_alcada`
  (`check_budget_availability`, `check_order_constraints_trigger`, `confirm_sicoob_order`,
  `decide_limit_increase_request`, `prepare_sicoob_order_confirmation`,
  `request_sicoob_order_approval`, `salvar_verba_pa`) **nenhuma toca em `quotes`**. Dos 18
  gatilhos de `public.quotes`, nenhum valida alçada: `aaa_guard_quote_governance_write` cuida de
  escopo de organização, número gerado pelo servidor e imutabilidade do orçamento enviado, e
  **retorna cedo quando `current_user` é o dono da tabela com `app.quote_governance_write`**.
- Consequência prática: a trava de alçada no orçamento é só do navegador
  (`src/hooks/useQuoteBuilderState.ts:200-206,220-241`). Um cliente que não a execute grava o
  orçamento em `pending_singular_approval` acima da alçada; a Singular aprova e só na confirmação
  do pedido o banco recusa (23514, `confirm_sicoob_order`). Não vaza dinheiro — gasta aprovação.
- Onde o fix tem de entrar: **dentro de `save_quote_atomic_idempotent_attested`**, que é o caminho
  que o front usa (`src/services/QuoteService.ts:395`) e é SECURITY DEFINER, por isso o gatilho de
  governança não o alcança. Um gatilho novo em `quotes` não resolveria.

## Remedição 2026-12-17 (verificação própria)

A alçada por **valor** do PA vale no servidor nas três etapas (pedido, transição do orçamento e gravação) — implementada em `20261205180000` (PR #688) e `20261213010000`, com os gatilhos duplicados (`trg_quote_respects_pa_alcada` + `zzzz_quote_respects_pa_alcada`) já consolidados.

O que resta **não é código**: alçada por categoria de produto e alçada nominal (por pessoa) exigem dizer quem aprova o que em cada cooperativa. Sem essa resposta não há valor a gravar nem regra a testar.

**Decisão pendente do dono:** alguma cooperativa aprova por categoria de produto ou por pessoa? Se sim, com quais limites e aprovadores. Se não, o item fecha como "não se aplica" e a alçada por valor é a única regra.

## Levantamento técnico (2026-12-24) — o que falta é regra, não código

| Peça | Existe? | Onde |
| --- | --- | --- |
| Alçada por **valor** do PA | Sim, aplicada no servidor | `pa_budgets.limite_alcada`; `tg_quote_respects_pa_alcada()` em `20261205180000_sic026_alcada_do_pa_na_transicao_do_orcamento.sql:8-57` |
| Verba mensal bloqueando no servidor | Sim | `20261219040000_pla_t056_*` |
| Política versionada por cooperativa | Sim | tabela `sicoob_approval_policies` (`schema-baseline.sql:27541`) |
| Tela de publicação da política | Sim | `src/pages/admin/sicoob/tabs/ApprovalPolicyTab.tsx` (688 linhas) |
| Alçada por **categoria de produto** | **Não** | sem coluna em `sicoob_approval_policies` nem em `pa_budgets` |
| Alçada **nominal** (por pessoa) | **Não** | idem |

`sicoob_approval_policies` guarda só `version`, `effective_from/until`, `is_active`, `forbid_self_approval` e `require_active_membership` — nenhum campo de limite ou aprovador.

Construir alçada por categoria ou por pessoa sem saber os limites e aprovadores de cada cooperativa produziria tela vazia e regra sem dado. **Aguarda decisão do dono** (agrupada com SIC-054).
