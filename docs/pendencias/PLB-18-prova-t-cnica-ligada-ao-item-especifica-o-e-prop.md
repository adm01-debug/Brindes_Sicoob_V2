# PLB-18 — Prova técnica ligada ao item, à especificação e à proposta

- Origem: Arte e prova técnica (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: G
- Impacto no negocio: a produção pode receber arte aprovada sem a especificação de aplicação correta.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

versão de arte por item com especificação técnica, ligada desde a proposta, com comparação entre versões e vínculo com o mockup.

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

### Estado real conferido em 2026-12-15 (producao)

- **PARCIAL_IMPLEMENTAVEL — falta decisao de produto, nao codigo**
- Medido em producao (15/12/2026): `sicoob_order_artwork_versions` tem 13 colunas (`id, order_id, version, file_path, file_sha256, identity_snapshot, status, is_latest, feedback, created_by, decided_by, decided_at, created_at`) e 3 FKs; `order_id` e NOT NULL e a FK aponta para `sicoob_orders(id) ON DELETE RESTRICT`. Nao existe coluna de item, de especificacao tecnica nem de vinculo com mockup. `is_latest` e por pedido, nao por item.
- `identity_snapshot` nao e especificacao: a RPC `create_sicoob_order_artwork_version` (`20260912180000_sicoob_finance_artwork.sql:451-457`) exige `bucket`, `path`, `sha256`, `verifier`, `byte_size` e `verified_at` — e identidade do ARQUIVO.
- A especificacao por item ja existe no pedido: `sicoob_order_items` tem `personalization_snapshot` (jsonb) e `personalization_amount`. Ou seja, o dado tecnico esta no item; o que falta e a versao de arte apontar para o item e congelar essa especificacao.
- Fluxo atual e um arquivo por PEDIDO: `supabase/functions/sicoob-document-ingest/index.ts:158` cria a versao; `src/hooks/orders/extensions/useOrderProductionReadiness.ts:18` e `src/hooks/orders/extensions/useOrderPilotApprovals.ts:38` leem por pedido.
- Volume: `sicoob_order_artwork_versions` 0 linhas e `generated_mockups` 0 linhas — nada exercitado ainda, entao a mudanca de contrato ainda e barata.
- **Decisao de produto pendente (dona do negocio):** a arte aprovada e uma por pedido (todos os itens no mesmo PDF) ou uma por item? Isso muda a tela de upload do cliente/vendedor e o contrato da edge de ingest. Sem essa resposta, implementar "por item" seria adivinhacao de UX.
- Plano de implementacao quando decidido (tudo em uma PR, DDL como migration):
  1. `sicoob_order_artwork_versions`: `sicoob_order_item_id uuid REFERENCES sicoob_order_items(id) ON DELETE RESTRICT`, `personalization_snapshot jsonb` (congela a especificacao do item no momento do envio) e `mockup_id uuid REFERENCES generated_mockups(id) ON DELETE SET NULL`.
  2. Indice parcial de versao vigente por item (`is_latest`) quando o modo por item for escolhido.
  3. View de comparacao entre versoes consecutivas do mesmo item (spec e arquivo), para a tela mostrar o que mudou.
  4. `sicoob-document-ingest` aceita `item_id` opcional e grava o snapshot; tela de arte do pedido lista/compare versoes por item e mostra o mockup vinculado.

### Implementado e em producao (medido em 2026-12-17)

O plano dos 4 passos acima esta inteiro na `main` e no banco — o doc estava so desatualizado:

1. **Colunas**: `information_schema.columns` em producao devolve, alem das 13 originais,
   `sicoob_order_item_id`, `personalization_snapshot` e `mockup_id` (migrations
   `20261212230000_plb18_art_item_version_approval.sql` e `20261213170000_plb18_arte_por_item.sql`,
   **ambas no ledger**).
2. **Indice de versao vigente por item**: `ux_sicoob_order_artwork_latest_scope` unico em
   `(order_id, COALESCE(sicoob_order_item_id, order_id)) WHERE is_latest` — permite uma versao
   vigente por item **e** mantem o modo por pedido funcionando (fallback para `order_id`).
   Somado a `idx_sicoob_order_artwork_item (sicoob_order_item_id, version DESC)`.
3. **Comparacao entre versoes**: `src/lib/sicoob/artworkComparison.ts` exporta
   `readArtworkSpecification`, `describeArtworkSpecification` e `compareArtworkVersions`, com
   `tests/lib/sicoob/artworkComparison.test.ts` ao lado.
4. **Edge e tela**: `supabase/functions/sicoob-document-ingest/index.ts:195` repassa
   `p_item_id` para a RPC quando o upload vem com item; `src/components/sicoob/orders/OrderPilotApprovalsTab.tsx:24,107`
   usa `compareArtworkVersions` para mostrar o que mudou entre versoes do mesmo item.

A decisao de produto que travava o item ("arte por pedido ou por item") foi resolvida **sem quebrar
nenhum dos dois**: o vinculo por item e opcional e o escopo da versao vigente cai para o pedido
quando `sicoob_order_item_id` e nulo.
