# Casos de Teste E2E por Papel

Este documento descreve os casos de teste (TC) por papel que os specs de
`e2e/` devem cobrir. Cada caso aponta a rota e o `data-testid` que existem hoje
em `src/` — o SSOT dos seletores é `e2e/fixtures/selectors.ts`.

Histórico: até 16/12/2026 este documento citava
`CHECKLIST_EXECUCAO_PREVIEW_POR_PAPEL.md` (que nunca existiu no repo),
`/meus-pedidos` (rota inexistente) e um botão "Aprovar em Lote" em
`/gestor/aprovacoes` (tela inexistente), e terminava os dois papéis com
"... (mais casos)". Foi reescrito contra o código real (VAR-175).

## Rotas reais (fonte: `src/App.tsx` e `src/routes/config/sicoob.ts`)

| Papel | Rota | Componente |
|---|---|---|
| Vendedor | `/pedidos` | `src/pages/OrdersPage.tsx` |
| Vendedor | `/pedidos/:id` | `src/pages/orders/OrderDetailPage.tsx` |
| Gerente PA | `/orcamentos` | `src/pages/QuotesPage.tsx` |
| Gerente PA | `/gestor/orcamentos` | `src/pages/GestorOrcamentos` |
| Gestor Compras | `/sicoob/pedidos` | `src/pages/sicoob/orders/OrdersPage.tsx` |
| Gestor Compras | `/sicoob/pedidos/kanban` | `src/pages/sicoob/orders/OrdersKanbanPage.tsx` |
| Gestor Compras | `/sicoob/pedidos/:id` | `src/pages/sicoob/orders/OrderDetailPage.tsx` |
| Todos | `/notificacoes` | `src/pages/NotificationsPage.tsx` (contém `NotificationPreferences`) |
| Todos | `/configuracoes` | `src/pages/MeuPerfilPage.tsx` |

## 1. Gerente PA (GP) — conta `qa+gerente@sicoob.test`

### TC-GP-01: Configurar Notificações
- **Objetivo:** persistir as preferências de notificação.
- **Passos:**
  1. Login como `qa+gerente@sicoob.test`.
  2. Abrir `/notificacoes` (aba de preferências) ou `/configuracoes`.
  3. Alternar os toggles de canais (`src/components/settings/NotificationPreferences.tsx`,
     `src/components/settings/OrderEventAlerts.tsx`).
  4. Recarregar a página.
- **Asserção:** os toggles mantêm o estado alterado após o reload.
- **Persistência:** `useNotificationPreferences` (`src/hooks/infrastructure/`),
  provado em `scripts/qa/simular-notification-preferences-auth.py`.

### TC-GP-02: Criar Pedido Normal
- **Objetivo:** fluxo feliz de criação de pedido.
- **Passos:**
  1. Login como `qa+gerente@sicoob.test`.
  2. Converter um orçamento aprovado em pedido (`QuoteConvertToOrder`,
     `src/components/quotes/QuoteConvertToOrder.tsx` — RPC
     `convert_quote_to_sicoob_order`).
  3. Abrir `/pedidos`.
- **Asserção:** `[data-testid="page-title-pedidos"]` renderiza e o pedido novo
  aparece na lista.
- **Rota correta:** `/pedidos` — **não** `/meus-pedidos`, que não existe.

### TC-GP-03: Criar Pedido Acima da Verba
- **Objetivo:** validar o alerta de verba ao montar um pedido acima do teto do PA.
- **Passos:**
  1. Abrir o carrinho do PA (`CartSidebar`).
  2. Observar o bloco `[data-testid="cart-pa-budget-balance"]`
     (`src/components/cart/CartPaBudgetBalance.tsx`).
- **Asserção:** quando `verba_consumida / verba_total >= 90%`, o `role="alert"`
  "Verba acima de 90% — novos pedidos podem exigir aprovação" fica visível.

## 2. Gestor Compras (GC) — aprovador do fluxo Sicoob

### TC-GC-01: Aprovação individual no Kanban
- **Objetivo:** mudar o estágio de um pedido Sicoob pela tela de kanban.
- **Passos:**
  1. Login como gestor.
  2. Abrir `/sicoob/pedidos/kanban`.
  3. Acionar um pedido no estágio atual.
- **Asserção:** o pedido muda de coluna e o status reflete a mudança.
- **Nota:** **não existe** "Aprovar em Lote" nem a rota `/gestor/aprovacoes`
  (`grep` em `src/` = 0). Aprovação massiva é dívida, não contrato — quando for
  construída, este caso ganha um TC próprio.

### TC-GC-02: Escopo de leitura por papel
- **Objetivo:** gestor só enxerga o que a alçada dele permite.
- **Asserção:** pedidos fora do escopo não aparecem em `/sicoob/pedidos`.
- **Prova de backend:** `scripts/qa/simular-escopo-gerencial-sicoob.py` e
  `scripts/qa/simular-escopo-orcamento-ativo.py` (job `transacoes`).

## 3. Conta de teste

As credenciais das personas ficam no environment `e2e-qa`
(`docs/agentes/github-ci.md:55-63`) e são consumidas só por
`e2e-authenticated`. Sem elas, os casos acima rodam como `test.skip` com motivo
declarado — nunca como `expect(true)`.

