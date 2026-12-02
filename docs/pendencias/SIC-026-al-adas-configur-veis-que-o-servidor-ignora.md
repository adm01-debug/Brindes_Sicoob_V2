# SIC-026 — Alçadas configuráveis que o servidor ignora

- Origem: 3. Verba/orçamento por PA e competência (Fluxos Sicoob)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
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
