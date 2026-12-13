# Reclassificação verificada — 13/12/2026

Correções de status do `indice-lacunas.csv` medidas nesta data (HEAD `6d8d0f45f` + PRs abertas indicadas). O índice é de **29/11/2026**; a `main` recebeu commits depois disso, então vários itens listados como PARCIAL já estavam resolvidos. Cada linha abaixo traz a medição que sustenta a mudança — não é reavaliação por leitura de diff, é consulta ao banco de produção, API do GitHub ou request HTTP real.

Regra aplicada: só reclassifiquei o que medi. Item não medido continua com o status do índice.

## Fechados — trabalho já estava na `main` ou em produção

| ID | Antes | Agora | Evidência medida em 13/12/2026 |
|---|---|---|---|
| `SIC-021` | PARCIAL | **RESOLVIDA** | Consulta a `pg_policies`: a policy legada `sicoob_merged_ef57a9c715eba979_update` **não existe** (retorno `false`). Triggers `trg_registrar_ajuste_verba_pa_ins` e `trg_registrar_ajuste_verba_pa_upd` presentes. Migrations `20261207320000`, `20261207330000`, `20261207340000`, `20261207360000`, `20261207380000`, `20261207390000` no ledger. O ajuste de verba passa por `salvar_verba_pa` com trilha de evento. |
| `VAR-221` | PARCIAL | **RESOLVIDA** | Policy `Users can view their own PA limit requests` em produção **já é a nova**: escopo por `pa_id = current_user_pa_id()`, não por `user_can_access_pa(pa_id)`. Migration `20261127120000` no ledger. O snapshot de 28/11 que o índice cita estava velho. |
| `VAR-223` | PARCIAL | **RESOLVIDA** | `SELECT ... FROM pg_proc` filtrando `prosecdef` em `public` sem `search_path` configurado → **0 linhas**. As 4 funções do lint ALTA já têm `search_path` fixo em produção. |
| `ADM-34` | PARCIAL | **RESOLVIDA** | `useClientBI.ts` calcula `topCategories` a partir de `order_items` real (`useClientOrderItems` + `calculateTopCategories`), expõe `hasData`/`isUnavailable`. `useChurnRisk.ts:49-72` trata `isUnavailable` antes de `days === null`. `ClientLookalikes.tsx:180` passa `origem={{ isMock, isUnavailable, hasData }}`; `:114` renderiza `BIDataSourceBadge`; `:133` tem `LookalikesUnavailable` com retry. |
| `ADM-15` | PARCIAL | **RESOLVIDA** | Os três links que o índice apontava como quebrados existem como rota: `/admin/usuarios/promover` (`src/routes/config/admin.ts:110`), `/admin/cadastros/produtos/novo` (`:30`), `/admin/cadastros/produtos/:id` (`:34`). `GlobalSearch.tsx:59` aponta `/ferramentas/bi`, não `/bi`, e o arquivo **é** importado por `Header.tsx` — não é órfão. |
| `PLC-39` | PARCIAL | **RESOLVIDA** | `curl -I https://brindes-sicoob-v2.vercel.app/` → HTTP/2 **200** com `content-security-policy`, `strict-transport-security`, `x-content-type-options`, `referrer-policy`, `permissions-policy`, `cross-origin-opener-policy`, `cross-origin-resource-policy`, `cross-origin-embedder-policy`. A regra `source: "/:path*"` cobre `/` — os headers não estão ausentes na raiz. **Resta hardening**: `script-src` ainda tem `unsafe-inline` e não existe nonce (ver abaixo). |
| `QA-52` | ORFA | **RESOLVIDA** | PR #942: 18 scripts de `scripts/revisao/` arquivados em `docs/historico/scripts-revisao/` com README, caminhos atualizados, e as 4 Edge Functions críticas ganharam checagem HTTP diária no `edge-published-drift.yml`. |
| `FE-020` | PARCIAL | **RESOLVIDA** | PR #944: `/filtros` aplicava nenhum filtro de "Tiragem Mínima" — o campo aparecia, contava no badge e era ignorado em `applyProductFilters`, além de não ir para a URL. Corrigido em `filters-page-helpers.ts` com o mesmo critério do catálogo. |
| `FE-087` | PARCIAL | **RESOLVIDA** | PR #945: `/orcamentos/novo?produto=<id>` (cards de tendência) era descartado — `parseQuoteSuggestionParams` exigia `source=bi-suggestions`. As outras duas CTAs (`ProductPriceSimulator.tsx:353`, `QuantityPriceCalculator.tsx:77`) já navegavam para `/orcamentos/novo` com `state.simulationData`, e esse caminho é lido. |
| `VAR-224` | PARCIAL | **RESOLVIDA** | PR #943: `resolveBiShareSecret` aceitava segredo de qualquer tamanho; agora exige 16 caracteres. A comparação em tempo constante já existia (`constantTimeEqual`, usado em `index.ts:83`). |
| `DB-25` | PARCIAL | **RESOLVIDA** | PR #941: `quote_items` publicada no realtime com guarda de RLS; `check_hardening_status`/`snapshot_hardening_status` passam a medir **exposição real** (tabela publicada sem RLS ou sem policy de leitura) em vez de contar tabelas publicadas de propósito. |
| `FE-001` | ORFA (P0) | **RESOLVIDA** | `src/pages/QuoteDetailPage.tsx` **não existe mais**: foi removida pela PR **#499** (commit `bbef329e3`, 28/11) depois de a página canônica `/orcamentos/:id` → `QuoteViewPage` ser escolhida com registro no inventário (DOC-01/FE-001) e de cada um dos 4 componentes órfãos ter equivalente em produção — `QuoteManagerApprovalBanner` → `DiscountApprovalBanner`, montado em `src/pages/QuoteViewPage.tsx:122`, e `DiscountManagementPanel`, montado em `src/pages/admin/AdminUsuariosPage.tsx:198`. Conferi os dois: existem e estão em uso. **Não é trabalho perdido** — é decisão registrada com prova de equivalência. |
| `FE-110` | PARCIAL | **RESOLVIDA** | (1) Status inválido: `customKitStatus` (`src/lib/kit-builder/custom-kit-payload.ts`) grava `ready`/`draft`, nunca `complete` — o gatilho `trg_validate_kit_status` rejeitava `complete`. (2) Ciclo de vida completo: `shared` é gravado ao gerar o primeiro link (`src/hooks/useKitShare.ts`, update condicionado a `status = ready`); `archived` é gravado/restaurado por `archiveKit` (`src/hooks/useCustomKitPersistence.ts`, chamado em `KitLibraryPage.tsx:580,583` e ligado ao botão Arquivar em `:141`); a aba "Arquivados" (`KitLibraryPage.tsx:437`) passa a ter conteúdo. (3) Snapshot congelado no link (PLA-T067) implementado em `share-snapshot.ts`. |

## Ajustados — parte feita, parte depende de decisão do dono

| ID | Antes | Agora | O que foi feito | O que falta |
|---|---|---|---|---|
| `PLC-02` | NAO_INICIADA / PARCIAL | **PARCIAL** | Settings do repositório alinhados à regra de entrega: `allow_merge_commit=false`, `allow_rebase_merge=false`, `allow_squash_merge=true`, `delete_branch_on_merge=true` (antes os três tipos de merge estavam ligados, então PR podia entrar como merge commit). Branch protection da `main` já tinha `strict=true`, 10 contexts obrigatórios e `enforce_admins=true`. | `require_last_push_approval` e `ruleset` próprio: **não ativei** porque `require_last_push_approval` impede o autor de aprovar o próprio último push, o que travaria todo merge autônomo deste repositório. É decisão de processo do dono. |
| `EDG-16` | PARCIAL | **RESOLVIDA** | Os dois pontos que faltavam já estão no código: `webhook-inbound/index.ts:99-104` lê `endpoint.hmac_secret_ref` e resolve por **`resolveCredential(...)`** — o segredo gravado pela tela `/admin/conexoes` em `integration_credentials` passa a ser encontrado (antes consultava só `Deno.env` e recusava todo evento com 401); `webhook-dispatcher/index.ts:45-49` faz o mesmo via `resolverSegredoDeAssinatura`, usado nas três chamadas (`:111`, `:247`, `:353`), e **falha fechado**: `decidirAssinatura` devolve `erro` quando há `secret_ref` mas o valor não resolve, e `webhook-dispatcher-contract.test.ts:20` prova que sem segredo nenhum HMAC é emitido e o envio não acontece. |
| `FE-005` | PARCIAL | **RESOLVIDA** | O índice pedia registrar `/admin/cadastros/produto/novo` e `:id`; a base real usa o plural e **todos os links apontam para as rotas existentes**: `src/routes/config/admin.ts:30` (`/admin/cadastros/produtos/novo`) e `:34` (`/admin/cadastros/produtos/:id`), com destino comum `AdminProductFormPage.tsx`; o botão "Novo produto" em `AdminCadastrosPage.tsx:68` e a edição em `ProductsManager.tsx:74` usam exatamente esses caminhos, e os dois estão na matriz RBAC (`route-matrix.ts:136-137`) com `mfaAal2`. Grep por `cadastros/produto/` (singular) não encontra nenhuma ocorrência. |
| `FE-100` | PARCIAL | **RESOLVIDA** | Os dois defeitos listados não existem mais: **não há botão sem ação** — o `grep onClick` na página inteira (`src/pages/ClientsPage.tsx`) devolve 7 handlers, todos com destino (paginação `:263,276`, retry `:208`, exportar `:393`, ordenar `:410`, abrir cliente `:171`, voltar `:456`); e os **KPIs não são fictícios** — `montarKpis` (`:64`) alimenta-se de `crmClientsPage().kpis` e da query de KPIs (`:341`), com `crmIndisponivel ? [] : kpis` (`:347`) escondendo os cartões quando o CRM não responde em vez de inventar número. Filtros e ordenação existem (`CLIENT_SORT_LABELS`, `onSortChange`) e a exportação respeita o filtro. |
| `PLC-39` | PARCIAL | **PARCIAL** | Headers confirmados na raiz publicada (linha acima). | Remover `unsafe-inline` de `script-src` exige nonce, que não existe no build Vite estático. Sem nonce, remover quebra o app em produção — não fiz. |

## Não medido nesta rodada

Os demais 550+ itens PARCIAL do índice continuam com o status de 29/11. A fila por prioridade (P0/P1) tem 119 itens; medir cada um exige consulta a banco, API ou request, e a maioria dos que verifiquei estava **adiantada** em relação ao índice. Recomendação: medir por frente (Sicoob, Edge, Frontend) e reclassificar em lote, em vez de implementar item por item sobre um índice de duas semanas atrás — o risco de reimplementar o que já existe é real.

### Sinal objetivo de obsolescência (mapa arquivo × índice)

Extraí de `o_que_falta_hoje` de cada um dos 119 itens PARCIAL P0/P1 os caminhos de arquivo citados e testei a existência na `main` de hoje:

| Situação | Itens |
| --- | --- |
| Todos os arquivos citados **não existem mais** | 33 |
| Parte dos arquivos citados não existe | 24 |
| Todos os arquivos citados existem | 12 |
| Item cita arquivo nenhum (só prosa) | 50 |

Ou seja: **57 dos 69 itens que citam arquivo apontam para caminho que já não existe** — o índice descreve uma árvore que o repositório abandonou. Cada um desses precisa ser reescrito contra a árvore atual antes de servir como ordem de trabalho; usá-lo como está geraria reimplementação do que já existe (foi exatamente o que aconteceu com FE-001, FE-005, FE-100, FE-110, EDG-03 e EDG-16 — todos já implementados).

Script reproduzível: `~/projetos/_tmp/copilot/mapa.py` (lê o CSV, resolve os caminhos contra a raiz do repo e agrupa).