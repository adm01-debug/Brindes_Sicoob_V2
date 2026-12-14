# PLB-53 — Jornada completa por teclado, zoom e leitor de tela

- Origem: Acessibilidade (Plano original, benchmark e backlog)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: risco de excluir usuários e de não conformidade com WCAG 2.2 AA.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

ensaio manual e automatizado da compra inteira (teclado, zoom 200/400%, leitor de tela, 320 px, aparelho real).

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

- PARCIAL em 2026-12-17. Entregue e em main (via #875, commits `152072284` e `a08622e62`): troca de orcamento pelo teclado no carrinho (`src/components/cart/CartHeaderButton.tsx`), correcao da rolagem horizontal de 39 px em 320 px (`src/components/layout/Header.tsx`) e cobertura em `tests/components/cart/cart-header-scroll.test.tsx` + `e2e/carrinho-320px-teclado.spec.ts`.
- Falta: zoom 200/400%, leitor de tela e ensaio em aparelho real.
