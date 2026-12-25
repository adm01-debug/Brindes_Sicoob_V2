# SIC-043 — SLA de pedido inerte

- Origem: 5. Carrinho/pedido (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: "Todos SLAs em conformidade" aparece sempre, mesmo com pedido parado há dias.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

RPC ou cron — definir o prazo na entrada em aprovação, recalcular `sla_status` e decidir o SLA por cooperativa.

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

- **PRONTO (23/12/2026).** O SLA deixou de ser inerte; a ficha estava desatualizada.

Ciclo completo, todo em `supabase/migrations/20261126120000_sicoob_order_sla_lifecycle.sql`:

| Etapa | Objeto | Linha |
|---|---|---|
| Prazo definido na entrada em aprovacao | `set_sicoob_order_sla_deadline()` + trigger | `:45`, `:74` |
| Avaliacao do prazo | `check_order_sla()` | `:85` |
| Recalculo de `sla_status` (normal/warning/critical) | `refresh_sicoob_order_sla_status()` | `:115`, `:149` |
| Encerramento ao sair da etapa de aprovacao | `close_sicoob_order_sla()` + trigger | `:186`, `:224` |
| Execucao periodica | job `sicoob-refresh-order-sla`, `*/15 * * * *` | `:236-242` |

Ou seja: as tres pendencias que a ficha listava — "definir o prazo na entrada", "recalcular `sla_status`"
e "um cron" — estao todas feitas. O `pg_cron` so agenda se a extensao existir (guarda `:230`), o que
impede erro em ambiente sem ela.

Frontend, `src/lib/sicoob/sla-cycle.ts`:

- `SLA_APPROVAL_STAGES` (`:13`) define em que etapas o prazo governa o pedido.
- `getSlaCycleStartedAt()` (`:22`) escolhe o **evento mais recente**, nao o primeiro da lista — o comentario
  em `:27-30` registra por que: herdar a ordem do chamador mediria o ciclo errado em silencio.
- `isSlaApprovalStage()` (`:18`) evita que o residuo `critical` faca o pedido reaparecer como urgente
  depois de decidido — exatamente o sintoma descrito no topo da ficha.

Verificacao executada: `npx vitest run tests/lib/sicoob/sla-cycle.test.ts` -> **8 testes, 8 passaram**.

O badge na tela vem de `src/pages/sicoob/orders/OrdersKanbanPage.tsx:63,77,83,112,116` (normal/warning/critical
com destaque de borda no critico).

Fica em aberto, e fora do escopo desta ficha: **o SLA ser diferente por cooperativa**. Hoje o prazo e
uniforme. Mudar isso e decisao de negocio (quais cooperativas tem prazo proprio e qual), nao engenharia.
