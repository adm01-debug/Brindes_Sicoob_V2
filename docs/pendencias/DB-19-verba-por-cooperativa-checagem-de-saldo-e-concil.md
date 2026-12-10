# DB-19 — Verba por cooperativa, checagem de saldo e conciliação de verba

- Origem: Verba/Sicoob (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: a cooperativa não controla teto global de gasto em brindes e o financeiro não enxerga divergência entre verba consumida e pedidos (marco de go-live "conciliação financeira").

## Estado real conferido

Commit 18833012e ("feat: teto da cooperativa passa a valer no banco e ganha tela (DB-19) (#473)") + migration supabase/migrations/20261126170000_cooperativa_budget_ceiling.sql fazem o teto agregado da cooperativa valer no banco via triggers (soma das verbas dos PAs não passa do teto; teto não cai abaixo do distribuído). Saldo é consultado antes de enviar pedido: src/components/cart/CartPaBudgetBalance.tsx exibe % consumido e alerta >=90% no carrinho. A tela 'Conciliação de verba por PA' com alerta de discrepância existe em src/components/sicoob/BudgetAuditCard.tsx (DivergenciaAlert quando há divergência, badge 'Conciliado'/discrepância), roteada em /gestor/auditoria (src/routes/config/sicoob-rbac.ts:26 → GestorAuditPage.tsx:203).

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Commit 18833012e ("DB-19 (#473)") faz o teto da cooperativa valer no banco via triggers; CartPaBudgetBalance.tsx mostra saldo no carrinho antes do pedido; BudgetAuditCard.tsx (rota /gestor/auditoria) tem a tela de conciliação de verba por PA com alerta de divergência.
