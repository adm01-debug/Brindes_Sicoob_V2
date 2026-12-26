# PLB-41 — Passagem formal do pedido ao fornecedor

- Origem: Pedido e execucao (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: G
- Impacto no negocio: a producao pode comecar com versao errada sem prova do que foi combinado.

## Estado real conferido

Nada de passagem formal existia. O que ja existia e foi reaproveitado:

- `sicoob_orders` — `status` texto livre, `requires_artwork`, `order_number`, `total_amount`, `delivery_address`.
- `sicoob_order_artwork_versions` (PLB-19) — versoes de arte com `file_sha256`, `status` e `is_latest`.
- `sicoob_approval_requests` (PLB-15) — trilha de aprovacao do pedido (`pending`/`approved`/`rejected`).
- `sicoob_order_item_destinations` (PLB-23) — distribuicao por item.
- `sicoob_actor_can_manage_fulfillment(uuid, uuid)` — autorizacao de expedicao por cooperativa.
- `sicoob_current_actor_can_read_order(uuid)` — leitura por pedido com RLS.
- `require_sicoob_artwork_before_production()` — ja bloqueia `logistic`/`in_production` sem arte aprovada.

Faltava o registro de **o que exatamente foi combinado com o fornecedor** e a prova de que ele aceitou.

## O que foi entregue

**Banco** — `supabase/migrations/20261227120000_plb41_handoff_fornecedor.sql`:

- `sicoob_supplier_handoffs` com `order_id`, `sequence`, `quote_id`, `artwork_version_id` /
  `artwork_version` / `artwork_sha256`, `commercial_snapshot`, `specification_snapshot`, `content_sha256`,
  `status` (`sent` / `accepted` / `divergent` / `superseded`), trilha `sent_by` / `sent_at` e
  `decided_by` / `decided_at` / `decision_note`, mais `superseded_by`.
- CHECKs de coerencia de estado, `decision_note` minima e snapshot obrigatorio.
- Indice unico parcial `ux_..._live` — **um pacote vivo por pedido**; reenvio marca o anterior como
  `superseded`.
- RLS de leitura por `sicoob_current_actor_can_read_order` + `plb41_actor_can_read_quote`.
- `protect_sicoob_supplier_handoff()` — pacote enviado nao pode ser editado nem apagado; correcao exige
  envio novo.
- `plb41_handoff_content_sha256()` — hash estavel do conteudo congelado.
- Gate `plb41_require_supplier_acceptance_before_production` — pedido com pacote vivo e sem aceite nao
  entra em producao. **Nao retroativo**: pedidos sem pacote continuam como estavam.
- RPCs `send_sicoob_order_supplier_handoff`, `decide_sicoob_order_supplier_handoff`,
  `get_sicoob_order_supplier_handoff`, `list_sicoob_supplier_handoffs_pending`, com grants.

**Front**:

- `src/lib/sicoob/supplierHandoff.ts` — regras compartilhadas (`liberaProducao`, `podeEnviarHandoff`,
  `podeDecidirHandoff`, `MOTIVOS_DIVERGENCIA_HANDOFF`, `descreverDivergencia`, `assinaturaPacote`).
- `src/hooks/sicoob/useSupplierHandoff.ts` — leitura do pacote, fila de pendentes, envio e decisao via RPC.
- `src/components/sicoob/orders/OrderSupplierHandoffCard.tsx` — card com resumo do pacote (hash, versoes,
  datas, resposta), envio com observacao e decisao com checklist de motivos de divergencia.
- `src/pages/sicoob/orders/OrderDetailPage.tsx` — `SupplierHandoffBlock` na coluna direita, ao lado do
  card de producao.
- `src/pages/sicoob/admin/SupplierHandoffQueuePage.tsx` — fila operacional de pacotes pendentes e
  divergentes.
- `src/routes/config/sicoob-rbac.ts` — rota `/gestor/compras/fornecedores`.
- `tests/lib/supplier-handoff.test.ts` — 6 testes.

## O que NAO foi coberto

- Reenvio automatico ao corrigir arte: hoje e acao manual (reenviar pacote).
- Notificacao por e-mail/WhatsApp ao fornecedor no envio — PLB-41 cobre a trilha, nao o aviso.
- Fluxo formal de revisao que invalida aceites anteriores e PLB-39.
- Aplicacao da migration em producao (regra 8: depende do dono).

## Camadas

- Banco: tabela, RLS, triggers de imutabilidade e gate de producao, 4 RPCs.
- Dominio: `src/lib/sicoob/supplierHandoff.ts`.
- Dados: `src/hooks/sicoob/useSupplierHandoff.ts`.
- UI: card no detalhe do pedido + fila operacional.
- Rotas: `/gestor/compras/fornecedores`.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Um unico pacote vivo por pedido; reenvio substitui o anterior.
- Sem aceite do fornecedor, o pedido nao entra em producao — mas o gate nunca retroage a pedidos sem pacote.
- Pacote nao muda depois de enviado; divergencia se resolve com envio novo.

## Raio de impacto

- `sicoob_orders` — leitura de status pelo gate; nenhuma escrita nova.
- `quotes` — apenas leitura (respeita o congelamento de `guard_quote_governance_write`).
- `sicoob_order_artwork_versions` — leitura da arte aprovada vigente.

## Dependencias

- PLB-19 (arte aprovada) — usado, nao alterado.
- PLB-15 (aprovacao do pedido) — lido como pre-condicao comercial.
- PLB-23 (destinos por item) — entra no snapshot de especificacao.
- PLB-39 (revisao formal) consome os pacotes criados aqui.
- Aplicacao da migration em producao (regra 8: depende do dono).

## Criterio de aceite

- [x] Pacote congelado com hash de conteudo e versao de arte.
- [x] Um pacote vivo por pedido, com reenvio substituindo o anterior.
- [x] Decisao do fornecedor registrada com prova minima e imutavel.
- [x] Gate de producao so libera com aceite, sem retroagir.
- [x] Card no detalhe do pedido e fila operacional com rota registrada.
- [x] Testes de dominio verdes (`npx vitest run tests/lib/supplier-handoff.test.ts` -> 6 passed).
- [x] `npx tsc --noEmit -p tsconfig.app.json` limpo.
- [x] `npx eslint` no card sem erros.
- [x] `check-migration-safety` e `check-sql-dialect` sem achados.
- [x] `check-route-ref-usage` limpo (199 arquivos).
- [ ] Migration aplicada e conferida em producao — **NAO VERIFICADO** (sem credencial Supabase).

## Estado final

- Codigo completo e validado estaticamente (tsc, eslint, vitest, gates de migration). PR aberta em
  `copilot/chore-stub5-241223-2000` (#1235).
- **NAO VERIFICADO em runtime**: migration nao aplicada, RPCs inexistentes em producao, tela nao aberta em
  navegador autenticado. A funcionalidade so passa a operar depois da aplicacao da migration pelo caminho
  oficial (regra 8).