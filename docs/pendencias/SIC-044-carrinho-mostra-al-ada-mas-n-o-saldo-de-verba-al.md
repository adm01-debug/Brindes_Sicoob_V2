# SIC-044 — Carrinho mostra alçada mas não saldo de verba; alçada por categoria com tipo incompatível

- Origem: 5. Carrinho/pedido (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o PA só descobre a falta de verba ao enviar o orçamento.

## Estado real conferido

**RESOLVIDO nas duas metades.**
1. *Saldo da competencia no carrinho*: `src/components/cart/CartPaBudgetBalance.tsx:34-47` le
   `useSicoobBudget()` (competencia corrente, `budgetService.ts:41-52`) e mostra total, consumido, % e disponivel,
   com alerta acima de 90%; esta montado no cabecalho do carrinho (`CartHeaderButton.tsx:317`).
2. *Tipo incompativel na alcada por categoria*: `src/hooks/admin/useApprovalThreshold.ts:25` compara
   `String(candidate.category_id) === item.category_id` — normaliza numero x string, que era a incompatibilidade.

O aviso de alcada do mes fica ao lado, em `CartApprovalThresholdNotice.tsx` (`CartHeaderButton.tsx:318`), com
mensagens distintas para "mes sem alcada", "alcada herdada" e "verba futura". O PA ve a falta de verba sem
enviar o orcamento.

## O que falta (auditoria)

UI e hook — saldo da competência no carrinho; normalizar o tipo da categoria.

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

## Remedição 2026-12-17 (verificação própria)

Saldo da verba visivel no carrinho e alcada comparando ids normalizados.

- `src/components/cart/CartPaBudgetBalance.tsx` renderizado em `src/components/cart/CartHeaderButton.tsx:317`;
- `src/hooks/admin/useApprovalThreshold.ts` com teste proprio `tests/hooks/useApprovalThreshold.test.tsx`.

Medicao: `git grep`/`git ls-tree` contra `origin/main` (88742ea9c); os caminhos acima existem e sao consumidos pelo fluxo. O `o_que_falta` original contava apenas arquivos, nao o uso — por isso o item ficou `PARCIAL` por inercia.
