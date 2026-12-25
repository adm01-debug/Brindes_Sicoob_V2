# PLB-42 — Produção e controle de qualidade

- Origem: Pedido e execução (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: G
- Impacto no negocio: lote com defeito só aparece no recebimento.

## Estado real conferido

O pedido entrava em produção sem nenhum registro do que o fornecedor confirmou
produzir. Material e técnica viviam só no snapshot de personalização copiado da
cotação; não havia quantidade produzida nem rejeitada; defeito só aparecia como
ocorrência (PLB-27) depois do recebimento, sem vínculo com lote ou arte.

## O que foi implementado

**Banco — `supabase/migrations/20261229120000_plb42_producao_controle_qualidade.sql`**

- `sicoob_production_batches`: lote por item do pedido com número sequencial
  (`UNIQUE(order_item_id, batch_number)`), fornecedor, material, técnica, arte
  aprovada de referência (`art_version_id`/`art_version`), quantidade planejada,
  produzida e rejeitada, status `draft | in_production | inspected | approved |
  rejected | cancelled`, trilha de confirmação de material e de inspeção.
- Índice único parcial `ux_sicoob_production_batches_aberto`: no máximo um lote
  aberto por item — dois lotes simultâneos duplicariam a contagem.
- CHECK `produzida + rejeitada <= planejada` no próprio banco, além do CHECK que
  exige `inspected_by`/`inspected_at` quando o lote é inspecionado.
- RLS de leitura por `sicoob_current_actor_can_read_order`; escrita só por RPC
  (`REVOKE INSERT/UPDATE/DELETE` de `authenticated`, `anon`, `PUBLIC`).
- `plb42_arte_aprovada_vigente(item, pedido)`: escolhe a arte aprovada do item,
  caindo para a arte no nível do pedido quando o item não tem arte própria.
- `open_sicoob_production_batch`: exige competência de expedição
  (`sicoob_actor_can_manage_fulfillment`), pedido em `confirmed | in_production |
  in_separation` e arte aprovada vigente; recusa abrir lote sem arte.
- `confirm_sicoob_production_batch_material`: registra o que o fornecedor
  respondeu e move o lote para `in_production`.
- `record_sicoob_production_batch`: aponta produzida/rejeitada, recusando soma
  acima do planejado e apontamento antes da confirmação de material.
- `inspect_sicoob_production_batch`: aprova ou reprova; a reprovação abre
  ocorrência de avaria (PLB-27) já amarrada ao item e ao lote; a aprovação é
  recusada se a arte do lote deixou de estar aprovada.
- `cancel_sicoob_production_batch` (motivo mínimo 10 caracteres) e
  `list_sicoob_production_batches`.

**Front**

- `src/lib/sicoob/productionBatch.ts`: regras puras — status que aceitam
  apontamento/inspeção, quantidade pendente, validação do apontamento, taxa de
  rejeição, exigência de produção completa e zero rejeição para aprovar.
- `src/hooks/sicoob/useProductionBatch.ts`: leitura e as cinco mutações de
  escrita, todas via RPC.
- `src/components/sicoob/orders/ProductionBatchCard.tsx`: resumo do lote (status,
  número, arte, produzidas, rejeitadas, taxa, pendentes) e o fluxo abertura →
  confirmação de material → apontamento → inspeção.
- `src/components/sicoob/orders/ProductionBatchesBlock.tsx`: um card por item.
- `src/pages/sicoob/orders/OrderDetailPage.tsx`: `ProductionBatchesSlot` na
  coluna lateral, depois da revisão (PLB-39).

## Regras de negocio

- Nenhum lote abre sem arte aprovada vigente do item.
- Nenhum apontamento antes de confirmar material e técnica com o fornecedor.
- Produção + rejeição nunca passa do planejado.
- Aprovar exige produção completa e zero rejeição; qualquer defeito vira
  reprovação, e reprovação abre ocorrência — o caminho é sempre o mesmo.
- Lote aprovado/reprovado/cancelado é definitivo.

## Raio de impacto

Nova tabela e novas funções; nenhuma escrita em `quotes`, `sicoob_orders` ou
`sicoob_order_items`. A única escrita fora da tabela nova é a ocorrência criada
na reprovação, no fluxo já existente do PLB-27.

## Dependencias

PLB-18 (arte por item), PLB-27 (ocorrências), `sicoob_actor_can_manage_fulfillment`
e `sicoob_current_actor_can_read_order`.

## Criterio de aceite

- [x] Lote abre com material, técnica e arte aprovada vigente.
- [x] Confirmação de material precede qualquer apontamento.
- [x] Somatório nunca passa do planejado (UI e banco).
- [x] Reprovação abre ocorrência no item do lote.
- [x] Card renderizado na tela de detalhe do pedido.

## Verificado

- `node scripts/check-migration-safety.mjs` — 18 migrations, nenhum achado.
- `node scripts/check-sql-dialect.mjs` — 18 migrations, nenhum achado.
- `npx tsc --noEmit -p tsconfig.app.json` — limpo.
- `npx eslint` nos arquivos tocados — 0 erros.
- `npx vitest run tests/lib/production-batch.test.ts` — 7 testes passando.
- `node scripts/check-route-ref-usage.mjs` — 200 arquivos, nenhum achado.

## NÃO VERIFICADO

- Migration não aplicada: sem credencial do Supabase nesta máquina.
- Telas não abertas em navegador autenticado.

## Riscos residuais

- Aprovação não libera expedição automaticamente; o gate de handoff (PLB-41)
  continua sendo a única passagem para produção do fornecedor.
- Lotes legados não existem; a regra é não retroativa.