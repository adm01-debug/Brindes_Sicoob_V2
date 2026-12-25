# PLB-39 — Revisão depois da aprovação e cancelamento parcial

- Origem: Aprovação e governança (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: G
- Impacto no negocio: qualquer ajuste depois da aprovacao exige cancelar tudo e recomecar.

## Estado real conferido

Nao existia fluxo de revisao nem cancelamento parcial. O que ja existia:

- `sicoob_orders` com maquina de estados (`validate_order_status_transition`, 20260911143000) — nao ha
  estado intermediario de revisao; o pedido pula direto para `cancelled`.
- `sicoob_order_items` — item sem status proprio; remover item nao rastreia quem pediu, por que, nem o que
  acontece com a arte aprovada ou com o pacote do fornecedor.
- `sicoob_order_item_destinations` (PLB-23) — distribuicao por item, reescrita inteira a cada envio.
- `sicoob_order_artwork_versions` (PLB-19) — arte por pedido e por item, com `status` e `is_latest`.
- `sicoob_supplier_handoffs` (PLB-41) — pacote enviado ao fornecedor com aceite.

Faltava o elo que a auditoria pede: uma revisao que registre o antes/depois, exija decisao de outra pessoa e
invalide os aceites que deixaram de valer.

## O que foi entregue

**Banco** — `supabase/migrations/20261228120000_plb39_revisao_apos_aprovacao.sql`:

- `sicoob_order_change_requests` com `escopo` (`item_quantity`, `item_cancel`, `destination_quantity`,
  `destination_cancel`), `quantity_before/after`, `total_before/after`, `motivo` (>= 20 chars),
  `before_snapshot` / `after_snapshot`, trilha `requested_by` / `decided_by` e o resultado da invalidacao
  (`invalidated_handoff_id`, `invalidated_artwork_count`).
- Indice unico parcial: **uma revisao pendente por pedido** — dois pedidos de revisao simultaneos tornariam o
  snapshot "antes" invalido.
- RLS de leitura por `sicoob_current_actor_can_read_order`; escrita apenas por RPC.
- `request_sicoob_order_change` — congela antes/depois, valida competencia na cooperativa (PLB-23) e recusa
  pedido encerrado.
- `decide_sicoob_order_change` — **recusa auto-decisao**; ao aprovar, na mesma transacao: reabre a arte
  aprovada afetada (`plb39_invalidar_arte`), invalida pacote ao fornecedor e aprovacoes pendentes
  (`plb39_invalidar_aceites`), aplica o ajuste (`plb39_aplicar_revisao`), recalcula o total
  (`plb39_recalcular_total_pedido`) e grava em `sicoob_order_history`.
- `get_sicoob_order_change` e `list_sicoob_order_changes_pending` — leitura com join do item e do destino.

**Front**:

- `src/lib/sicoob/orderRevision.ts` — regras puras (pedido aceita revisao, escopo exige destino/quantidade,
  quem solicita nao decide, validacao de motivo/nota/quantidade, variacao do total, descricao do efeito).
- `src/hooks/sicoob/useOrderRevision.ts` — leitura da revisao, fila de pendentes, solicitacao e decisao via RPC.
- `src/components/sicoob/orders/OrderRevisionCard.tsx` — card com resumo da revisao, dialog de solicitacao
  (escopo, item, destino, quantidade, motivo) e dialog de decisao (aprovar / recusar com justificativa).
- `src/components/sicoob/orders/OrderRevisionBlock.tsx` — liga o card aos itens e destinos reais do pedido.
- `src/pages/sicoob/orders/OrderDetailPage.tsx` — `OrderRevisionSlot` na coluna direita.
- `src/pages/sicoob/admin/OrderRevisionQueuePage.tsx` — fila operacional com dias de espera.
- `src/routes/config/sicoob-rbac.ts` — rota `/gestor/compras/revisoes`.
- `tests/lib/order-revision.test.ts` — 7 testes.

## O que NAO foi coberto

- Confirmacao formal do fornecedor depois de a revisao ser aprovada: o pacote e invalidado e precisa ser
  reenviado pelo fluxo do PLB-41 — nao ha reenvio automatico.
- Alteracao de preco unitario: a revisao trata quantidade, destino e cancelamento, nao reprecificacao.
- Aplicacao da migration em producao (regra 8: depende do dono).

## Camadas

- Banco: tabela, indices, RLS, 6 funcoes e 2 RPCs publicas.
- Dominio: `src/lib/sicoob/orderRevision.ts`.
- Dados: `src/hooks/sicoob/useOrderRevision.ts`.
- UI: card no detalhe do pedido + fila operacional.
- Rotas: `/gestor/compras/revisoes`.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Pedido encerrado (`completed`, `cancelled`, `rejected`) nao aceita revisao.
- Quem solicita nao decide; a decisao exige competencia de compra na cooperativa.
- Aprovar reabre arte, invalida o pacote ao fornecedor e recusa aprovacoes pendentes.
- Recusar exige justificativa de 10 caracteres; aprovar aplica o ajuste na mesma transacao.

## Raio de impacto

- `sicoob_orders` — apenas `total_amount` recalculado pela revisao.
- `sicoob_order_items` e `sicoob_order_item_destinations` — escritos somente dentro de `SECURITY DEFINER`.
- `sicoob_order_artwork_versions` — arte aprovada afetada volta para `revision`.
- `sicoob_supplier_handoffs` — pacote vivo vira `divergent` com nota do sistema.
- `sicoob_approval_requests` — pendentes viram `rejected` com nota.

## Dependencias

- PLB-23 (distribuicao por destino) — usada, nao alterada.
- PLB-19 (arte por item) — usada, nao alterada.
- PLB-41 (pacote ao fornecedor) — invalidado pela revisao.
- PLB-15 (aprovacao do pedido) — pendentes recusadas pela revisao.
- Aplicacao da migration em producao (regra 8: depende do dono).

## Criterio de aceite

- [x] Revisao registrada com antes/depois e motivo auditavel.
- [x] Uma unica revisao pendente por pedido.
- [x] Solicitacao e decisao em pontas separadas, com recusa de auto-decisao.
- [x] Aprovacao reabre arte, invalida pacote e recusa aprovacoes pendentes na mesma transacao.
- [x] Cancelamento parcial por item e por destino, com total recalculado.
- [x] Card no detalhe do pedido e fila operacional com rota registrada.
- [x] Testes de dominio verdes (`npx vitest run tests/lib/order-revision.test.ts` -> 7 passed).
- [x] `npx tsc --noEmit -p tsconfig.app.json` limpo.
- [x] `npx eslint` nos arquivos tocados sem erros.
- [x] `check-migration-safety` e `check-sql-dialect` sem achados.
- [x] `check-route-ref-usage` limpo (200 arquivos).
- [ ] Migration aplicada e conferida em producao — **NAO VERIFICADO** (sem credencial Supabase).

## Estado final

- Codigo completo e validado estaticamente (tsc, eslint, vitest, gates de migration). PR aberta em
  `copilot/chore-stub5-241223-2000` (#1235).
- **NAO VERIFICADO em runtime**: migration nao aplicada, RPCs inexistentes em producao, tela nao aberta em
  navegador autenticado. A funcionalidade so passa a operar depois da aplicacao da migration pelo caminho
  oficial (regra 8).