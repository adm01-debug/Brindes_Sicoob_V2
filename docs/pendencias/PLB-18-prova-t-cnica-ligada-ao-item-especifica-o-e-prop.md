# PLB-18 — Prova técnica ligada ao item, à especificação e à proposta

- Origem: Arte e prova técnica (Plano original, benchmark e backlog)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: G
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
