# Workflow de Pedidos — Documentação Técnica

> Medido em 13/12/2026 contra a `main` e contra o banco de produção (seções 2 e 3 reconferidas em 26/12/2026).
> Este documento descreve **dois workflows distintos**. Confundi-los é o erro mais comum aqui,
> porque os dois arquivos exportam um tipo chamado `OrderStatus` — em idiomas diferentes.

## 1. Workflow principal (`public.orders`)

Status em **português**.

| Camada | Arquivo |
| --- | --- |
| Regra de transição (fonte única) | `src/constants/orders.ts` (`VALID_TRANSITIONS`, `canTransitionTo`) |
| Aplicação na escrita | `src/hooks/orders/useOrders.ts` (`validateStatusTransition`) |
| Aplicação no banco | trigger `tr_validate_main_order_status` → `public.validate_main_order_status_transition()` |

### Cadeia de status

```
rascunho → enviado_gestor → aprovado_gestor → enviado_vendedor
        → em_producao → em_separacao → em_transporte → entregue → concluido
```

### Tabela de transições permitidas

| De | Para |
| --- | --- |
| `rascunho` | `enviado_gestor`, `cancelado` |
| `enviado_gestor` | `aprovado_gestor`, **`rascunho`**, `cancelado` |
| `aprovado_gestor` | `enviado_vendedor`, `cancelado` |
| `enviado_vendedor` | `em_producao`, `cancelado` |
| `em_producao` | `em_separacao`, `cancelado` |
| `em_separacao` | `em_transporte`, `cancelado` |
| `em_transporte` | `entregue`, `cancelado` |
| `entregue` | `concluido`, `cancelado` |
| `concluido` | — (terminal) |
| `cancelado` | — (terminal) |

`enviado_gestor → rascunho` é a **devolução para correção**: é a única transição regressiva do fluxo
e existe de propósito. Repetir o mesmo status (`atual === próximo`) é sempre aceito, para que um
`PATCH` que não muda o status não falhe.

Qualquer tentativa de pular etapa — `rascunho → aprovado_gestor`, `enviado_vendedor → entregue` —
é recusada **nas duas pontas**: o hook lança `Transição de status inválida: de X para Y` antes do
`UPDATE`, e o trigger levanta a mesma mensagem se a escrita chegar ao banco por outro caminho
(edge function, SQL manual, RPC).

### Origem do mapa no banco

`supabase/migrations/20260927200207_duplicate_order_atomic.sql` é a definição canônica. As migrations
anteriores definiam o mapa **em inglês** (`pending`, `waiting_approval`, …), o que tornava impossível
mover qualquer pedido depois que `orders.status` passou a usar português. A migration de duplicação
substituiu a função. **Não reintroduza o mapa em inglês**: `tests/constants/order-status-transitions.test.ts`
compara o mapa do TS com o SQL e falha se as duas pontas divergirem.

## 2. Workflow Sicoob (`public.sicoob_orders`)

Status em **inglês**.

| Camada | Arquivo |
| --- | --- |
| Regra de transição (fonte única) | `src/types/sicoob/orders.ts` (`SICOOB_VALID_TRANSITIONS`, `canSicoobTransitionTo`) |
| Aplicação na escrita | `src/services/sicoob/orderService.ts`, `src/hooks/useSicoobApprovals.ts` |
| Aplicação no banco | trigger `tr_validate_sicoob_order_status` → `public.validate_order_status_transition()` |

### Cadeia de status

```
draft → pending → waiting_approval → confirmed → in_production → in_separation
      → in_transit → delivered → completed
```

Desvios:

- `waiting_approval` pode ir para `escalated_to_board` (alçada superior), que resolve em `confirmed` ou `rejected`.
- `confirmed` também aceita `logistic` (fluxo legado, resolve em `completed`).
- `rejected` volta para `draft` ou `pending` (reenvio após correção).
- `pending → confirmed` existe no mapa do front (botão "Aprovar" dentro da alçada). O trigger não aceita
  o salto direto: a RPC `confirm_sicoob_order` passa por `waiting_approval` na mesma chamada.
- `cancelled` a partir de qualquer status ativo, exceto `rejected`; `completed` e `cancelled` são terminais.

A edição de itens só é permitida em `draft` (`canEditSicoobOrderItems`).

### Origem do mapa no banco

`supabase/migrations/20260911143000_sicoob_order_budget_atomicity.sql:102` é a definição canônica;
`20260922162000_sicoob_workflow_function_acl.sql` ajusta apenas as permissões da função.

## 3. Auditoria e timeline

Cada fluxo tem a própria trilha, em tabelas diferentes:

- `orders` → tabela `order_audit_events`. O trigger `trg_log_order_status_change` grava mudanças de
  `status` e `fulfillment_status`; a UI também grava pela RPC `log_order_audit_event`
  (`src/hooks/orders/useOrders.ts`). Exibida por `src/components/orders/OrderAuditTimeline.tsx`, usado por
  `src/components/orders/OrderDetailSheet.tsx` e `src/pages/OrderDetailPage.tsx`.
- `sicoob_orders` → tabela `sicoob_order_history`. O trigger `tr_record_sicoob_order_status_event` grava as
  mudanças de `status`. Lida por `src/hooks/useSicoobOrderHistory.ts` e exibida por
  `src/components/orders/OrderHistoryTimeline.tsx` na aba Timeline de
  `src/pages/sicoob/orders/OrderDetailPage.tsx`.

Como os triggers gravam no banco, uma mudança de status feita por edge function ou por SQL também aparece
na timeline.

## 4. Testes

| O que é verificado | Arquivo |
| --- | --- |
| Transições dos dois fluxos + paridade TS ↔ SQL | `tests/constants/order-status-transitions.test.ts` |
| Filtros e leitura de pedidos | `tests/e2e/orders-module.test.ts` |

Rodar: `npx vitest run tests/constants/order-status-transitions.test.ts`

Não existem `src/hooks/useOrders.test.ts` nem `src/types/sicoob/orders.test.ts` — versões antigas deste
documento os citavam por engano.