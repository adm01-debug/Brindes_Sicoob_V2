# Inventario do garimpo — Brindes_Sicoob_V2

Varredura iniciada 2026-12-31 em `origin/main` = `d14312fbf`. Somente leitura para diagnostico;
nenhum item daqui foi apagado. Uma linha por item: origem | item | veredito | evidencia | PR de entrega.

Vereditos: **A** ja esta na main igual ou melhor · **B** substituido por algo que faz tudo ·
**C** parcial/ausente, deveria existir · **D** planejado e nunca iniciado · **E** removido por ordem do dono.

## Contagem por fonte (passo 1)

| Fonte | Quantidade | Como foi lida |
|---|---|---|
| PRs fechadas sem merge | 159 | `gh pr list --state closed` + `refs/pull/N/head` (todas com ref local) |
| PRs fechadas com conteudo unico | 144 | `git diff merge-base..ref` + `git show origin/main:<arquivo>` byte a byte |
| PRs fechadas com codigo unico (`src/`/`supabase/`) | 81 | filtro por pasta |
| PRs fechadas, pequenas (1-4 arquivos) | 48 | filtro por tamanho |
| Branches remotas fora da main | 70 heads | `git ls-remote` |
| Tags `arquivo/*` | 1.555 | `git ls-remote` |
| Refs `autosave/*` + `arquivo/*` + `resgate/*` | 2.657 | `git ls-remote` |
| PRs fechadas e revertidas depois | 33 reverts | `git log --grep='^Revert'` |
| Stash | 1 (50 arquivos, 4.496 linhas) | `git stash show --name-only` |
| Worktrees | 30 | `git worktree list` |
| Testes criticos ignorados | 27 | `scripts/check-critical-test-skip-budget.mjs` (baseline) |
| PRs abertas | 38 | `prs Brindes_Sicoob_V2` |

## Itens com veredito

| Origem | Item | Veredito | Evidencia | Entrega |
|---|---|---|---|---|
| Stash `stash@{0}` | 50 arquivos, 4.496 linhas (testes de sentry, geo-blocking, favoritos) | **A** | 49 de 50 arquivos identicos byte a byte em `origin/main`; o unico que difere (`scripts/automation.config.json`) tem 8 linhas **a mais** na main | — nada a fazer |
| PR fechada #1240 -> revert #1248 | Custo inventado de 70% e clamps de tela/payload | **A** | `git diff origin/main...bffd54313` e `...8f6ec92f9` vazios: os dois estao integralmente absorvidos; `0.7` nao existe mais em `src/utils/quote-calculations.ts`; reincorporado por #1263, #1265, #1300 | — nada a fazer |
| PR fechada #1194 (EDG-29) | Observacao do cliente e vendedor na projecao publica | **A** | `get_public_quote_approval` em producao ja tem `response_notes` (pos. 708) e `seller` (pos. 826) | — nada a fazer |
| PR fechada #1267 | Policy de `product_price_freshness_overrides` exige admin, mas a tela abre para supervisor | **C — PR aberta #1342** | Producao: 4 policies, todas "Admins can ...". O supervisor ve o botao e a escrita e recusada em silencio | #1342 (travada so no gate de banco) |
| PR fechada #1320 | SIC-080: heranca da arte aprovada nao funciona | **C — PR aberta #1344** | `pg_proc` sem nenhuma funcao de heranca; a copia nasce `pending_review` | #1344 (travada no gate + 1 ref warning) |
| PR fechada #1172 | PLC-35: `check_rls_denials` agenda a cada 15 min e nunca dispara | **C — PR aberta #1321** | `rls_denial_log` tem **0 linhas** e `max(created_at)` nulo (nunca recebeu nada); cron `sicoob-rls-denial-health` (`*/15`) vivo; `check_query_denials` nao existe no banco | #1321 (travada so no gate) |
| PR fechada #1172 | Colisao de versao de migration | **C** | A main ja usa `20261223120000` para `var162_realtime_chaves_mcp`; a PLC-35 usava o mesmo numero. Se entrar como esta, colide no ledger | corrigir ao aplicar #1321 |
| PR fechada #1180 | Desfazer (`.volta.sql`) da `20261222193000_db26_log_acesso_dado_pessoal_lgpd` | **A** | A migration da LGPD esta na main e o arquivo de desfazer e passo de entrega, nao funcionalidade | — nada a fazer |
| PR fechada #1277 | `sic131_conferencia_recebimento_pedido_avulso` | **A** | `20261226131000_sic131_...` existe na main | — nada a fazer |
| Garimpo anterior (PR #1246) | 7 arquivos apagados e devolvidos sem ligacao | **C** | Os 7 arquivos voltaram e **nenhum** e importado: `SearchWithSuggestions` so aparece em `src/components/search/index.ts:1` (barril). Falta portar cada funcao para a tela viva | a fazer |
| Testes P0 `03-quote-blocked` | 2 cenarios criticos ignorados (`sync_quote_to_crm 502`, `crm-db-bridge 503`) | **C/D** | `test.skip` incondicional; o corpo e so assercao ("escrever esses corpos e outra PR") | a fazer |
| Testes P0 `04-checkout-blocked` | 3 cenarios ignorados (erro 500, rollback, dupla submissao) | **C/D** | idem | a fazer |
| Testes P0 `05-admin-down` | 4 cenarios ignorados (500 no diagnostico, 401 do MCP, 503 geral, revogacao de chave) | **C/D** | idem | a fazer |
| Testes P0 `06-auth-lifecycle` e `07-rls-enforcement` | 6 cenarios | **BLOQUEADO PELO DONO** | `test.skip(!E2E_USER \|\| !E2E_PASS)`: falta o secret do environment `e2e-qa` | depende do dono |

## Gargalo medido (nao e codigo)

Das 38 PRs abertas, **21 tem CI vermelha**. Em **9 de 9** conferidas, a unica vermelha e o job
`Liberacao de banco` ("entrega com banco: peca ao coordenador"). Duas (#1345, #1303) tem tambem
`Gate de ref warnings do React`. Ou seja: o trabalho esta pronto e o que barra e a **marca do
coordenador**, nao defeito.

## Segunda leva de vereditos (31/12)

| Origem | Item | Veredito | Evidencia | Entrega |
|---|---|---|---|---|
| `GlobalSearch.tsx` (PR #1246) | Filtrar resultado da busca global por tipo (chips) | **B** | `GlobalSearchPaletteView.tsx:311` renderiza `TypeChip` "Todos"/por tipo com `SearchResultTypes` (`:293-321`, role group "Filtrar por tipo de resultado") e `SearchResults` filtra por `activeType` | ja vale na tela viva |
| `SmartSuggestions.tsx` (PR #1246) | Autocompletar inline no campo enquanto se digita (completar termo com Tab/Enter) | **C — entregue** | O arquivo resgatado e mock (`MOCK_SUGGESTIONS`) e nao tem caller. A funcao real faltava: `SmartSearchInput.tsx` chamava `completarTermo` com history/quick vazios e nao tinha Tab. Implementado texto fantasma em `SearchInputControl` + `useInlineCompletion` + Tab/Enter aceita o termo; teste `tests/components/search/SmartSearchInput-autocomplete.test.tsx` | `copilot/garimpo-inventario-311231-1445` |
| `BulkImportDialog.tsx` (PR #1246, nº 5) | Avisar SKU ja existente na importacao em massa | **B** | Fluxo vivo `BulkImportPanel.tsx:95-110,159-181` usa `listExistingLocalSkus` (`src/lib/local-products.ts:42`), alerta `skus-ja-existentes`; teste `tests/components/BulkImportPanel.sku-existente.test.tsx`. O Dialog usa `checkExistingSkus` e nao e renderizado por ninguem | — nada a fazer |
| `TechniqueSelector.tsx` (PR #1246, nº 30) | Filtrar tecnicas por prazo e preco | **B** | `src/components/pricing/simulator/TechniqueSLACard.tsx` cobre prazo; selecao viva em `src/components/pricing/simulator/TechniqueSelector.tsx:30` | — nada a fazer |
| `GestorApprovalsPage.tsx` (PR #1246, nº 73) | Historico de decisoes do gestor + exportacao | **A + C — entregue** | `ApprovalHistoryCard` ja e renderizado na tela (`GestorApprovalsPage.tsx:522`). Faltava exportar o historico: `ExportButton` + colunas CSV/JSON na mesma tela | `copilot/garimpo-inventario-311231-1445` |
| `SavedFilters.tsx` (PR #1246, nº 20) | Marcar preset como padrao e reaplicar ao abrir | **C — entregue** | `PresetsBar.tsx`: `setDefault`/`getDefaultPreset` ligados com menu "Tornar padrao", selo e aplicacao automatica uma vez | `copilot/garimpo-inventario-311231-1445` |
| `RelatedProducts.tsx` (PR #1246, nº 36) | "Recomendados para voce" por pontuacao de tags | **C — entregue** | `ProductDetail.tsx` monta `RelatedProductsSection`; `RelatedProducts` ligado no detalhe do produto | `copilot/garimpo-inventario-311231-1445` |

## Fontes varridas (somente leitura)

- `git log --diff-filter=D`: `f3e66c11a` (#1246, 85 caminhos / 10.868 linhas — ver `apagados-pr-1246.md`), `529ac5022` (QuickTestLogin removido por seguranca = **E**), `ae57ba1eb` (teste de favoritos), `d14312fbf` (testes do crm-db-bridge) — tudo catalogado nos arquivos de `docs/garimpo/`.
- 33 reverts (`git log --grep='^Revert'`): os recentes (`8f6ec92f9` #1240, `0cfb4b700` #1117) estao absorvidos e os arquivos existem na main com conteudo mais novo; os 31 antigos (fev–mai 2026) sao de UI/estilos (header, forwardRef, SmartSearchInput) — nada de negocio a ressuscitar.
- Quarentena `supabase/migrations/README-quarentena-20251228.md`: 12 esqueleto de 2025 nunca aplicados, o proprio documento diz "nao reative"; so nomes em `SYSTEM_TABLES` do DataHub (lista de bloqueio). **E**.

## Alarme 10512 (CORRIGIR #1356) — NAO EXECUTADO

A PR #1356 e de outro agente (`claude_adm01/determined-brown-4gfu0d`, `2e9950d2e`); regra: branch alheia e
somente leitura. O defeito apontado e real: `guard_profile_authority_fields` (`20261013115605_harden_sicoob_budget_authority.sql:271-321`)
lista `singular_id` no INSERT/UPDATE mas nao `central_id`; falta o `REVOKE EXECUTE` nas 3 funcoes. Registrado para o autor da PR.
