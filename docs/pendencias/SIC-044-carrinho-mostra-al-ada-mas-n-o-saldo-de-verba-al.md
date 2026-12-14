# SIC-044 — Carrinho mostra alçada mas não saldo de verba; alçada por categoria com tipo incompatível

- Origem: 5. Carrinho/pedido (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o PA só descobre a falta de verba ao enviar o orçamento.

## Estado real conferido

NAO IMPLEMENTADO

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
