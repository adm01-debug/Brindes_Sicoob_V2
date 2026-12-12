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

## Ajustados — parte feita, parte depende de decisão do dono

| ID | Antes | Agora | O que foi feito | O que falta |
|---|---|---|---|---|
| `PLC-02` | NAO_INICIADA / PARCIAL | **PARCIAL** | Settings do repositório alinhados à regra de entrega: `allow_merge_commit=false`, `allow_rebase_merge=false`, `allow_squash_merge=true`, `delete_branch_on_merge=true` (antes os três tipos de merge estavam ligados, então PR podia entrar como merge commit). Branch protection da `main` já tinha `strict=true`, 10 contexts obrigatórios e `enforce_admins=true`. | `require_last_push_approval` e `ruleset` próprio: **não ativei** porque `require_last_push_approval` impede o autor de aprovar o próprio último push, o que travaria todo merge autônomo deste repositório. É decisão de processo do dono. |
| `PLC-39` | PARCIAL | **PARCIAL** | Headers confirmados na raiz publicada (linha acima). | Remover `unsafe-inline` de `script-src` exige nonce, que não existe no build Vite estático. Sem nonce, remover quebra o app em produção — não fiz. |

## Não medido nesta rodada

Os demais 550+ itens PARCIAL do índice continuam com o status de 29/11. A fila por prioridade (P0/P1) tem 119 itens; medir cada um exige consulta a banco, API ou request, e a maioria dos que verifiquei estava **adiantada** em relação ao índice. Recomendação: medir por frente (Sicoob, Edge, Frontend) e reclassificar em lote, em vez de implementar item por item sobre um índice de duas semanas atrás — o risco de reimplementar o que já existe é real.