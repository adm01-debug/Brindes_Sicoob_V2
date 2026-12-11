# Auditoria zero-perda — worktrees órfãos e branches vivas (2026-12-09)

Objetivo: provar, item a item, que **nenhum trabalho de agente de IA ficou perdido fora da `main`** —
nem em branch remota, nem em worktree local órfão, nem em árvore de trabalho suja.

Método, em três camadas:

1. **Branch remota:** `git ls-remote --heads origin` (fonte real do remoto, sem os refs `origin-arquivo/*`
   do clone) e, para cada branch, `git diff --numstat <merge-base>..origin/<b>` + comparação de conteúdo
   arquivo a arquivo com `origin/main`.
2. **Worktree órfão:** para cada worktree em `~/projetos/_worktrees/Brindes_Sicoob_V2/`, as **linhas `+`**
   do diff `merge-base..HEAD` foram procuradas, uma a uma, no arquivo correspondente da `main`. Linha
   ausente = candidato a resgate; linha presente = trabalho já incorporado.
3. **Árvore suja:** `git status --porcelain` sem `??`, hash do arquivo em disco x `HEAD:<f>` x
   `origin/main:<f>`, para separar **edição local real** de ruído de checkout.

## 1. Branches remotas

| Branch | Veredito | Evidência |
| --- | --- | --- |
| `feat-adm18-historico-de-cupom` | já na `main`, versão superior | `main` tem `CouponRedemptionsPanel` + RPC `redeem_coupon` (migration `20261207120000`) + teste com 3 casos de desconto; a branch era a primeira versão (colunas `code/reference`, erros em inglês) |
| `feat-edg09-creds-health` | já na `main` | `expert-chat/index.ts`, `external-db-bridge/index.ts` e o teste de creds idênticos; o diff restante era **reversão** de correções mais novas |
| `fix-var202-alcada-superior` | já na `main` | passo "Simular teto de alçada superior" já em `ci.yml:153-154`; o resto era downgrade de `setup-node` |
| `chore-edg32-despublicar-verify-email` | 0 commits à frente | conteúdo já na `main` |
| `fix-cron-notificacoes-401` | 0 commits à frente | conteúdo já na `main` |
| `fix-plc34-csp-gate` | 0 commits à frente | conteúdo já na `main` |
| `computador_local` | 0 commits à frente | só falta o README que a #835 adicionou |
| `automation/inventario-estado` | dado gerado | `banco.json` e `edges.json` idênticos; só `rotas.json` difere |
| `tmp-restore-557` | preservada | bump do codeql do dependabot; a #557 segue aberta |
| `claude/ci-confirma-publicacao` (#833) | outro agente, verde | não tocada |
| `claude/docs-vercel-equipe-pro` (#834) | outro agente, verde | não tocada |
| `main` | — | `a6b3bbec2` |

## 2. Worktrees locais (83)

| Grupo | Worktrees | Veredito |
| --- | --- | --- |
| Conteúdo já na `main` | `sq-t035`, `sq-t044`, `plc47`, `plb09`, `h4`, `p638`, `p668`, `p671`, `p661`, `h6`, `seq-650`, `seq-689`, `seq-695`, `rb-650`, `rb-692`, `rb-585`, `plc03`, `p611`, `p585`, `plb09`, `p678`, `p650`, `fe100`, `doc11`, `bi739`, `bi745`, `bi744`, `auto` | linha a linha, todo símbolo adicionado (`esquecerChaveDeCriacao`, `haEdicaoPosteriorAoEnvio`, `carriersForUf`, `cotarFreteNoEspelho`, `verificar_acesso_por_ip`, `coverage-ratchet.mjs`) já existe na `main` |
| Reversão — não volta | `p629`, `p681`, `pr681`, `rb-681`, `r701`, `resgate`, `rev-fix-falha-de-consulta` | a `main` tem a versão **posterior**: `error-monitor` com `requireInternalService`/coluna `message`, `qa-block-monitor` completo (a branch tem o stub 410), `ProductMatchPage` com o tratamento novo de falha de consulta |
| Cópia de outra branch | `rb-681` | mesmo conteúdo de `p681` |

Conclusão: **nenhum arquivo de trabalho ficou só nos worktrees.** Todo arquivo tocado (`carriers-for-destination.ts`,
`quote-create-key.ts`, `FreightEstimator.tsx`, `useIPValidation.ts`, `coverage-ratchet.mjs`, as migrations
`20261203010000`, `20261206000100` e `20261204142300`) existe na `main`, e nenhum símbolo adicionado por
esses worktrees está ausente.

## 3. Árvores de trabalho sujas (5) — preservadas, não apagadas

| Worktree | Alterados | Edição local real | Situação |
| --- | --- | --- | --- |
| `rev-comparador-edge` | 253 | 205 | HEAD fora da `main`, estado de checkout interrompido |
| `rev-fix-laco-notificacao-raiz-` | 230 | 189 | idem |
| `sic021` | 110 | 84 | idem |
| `pr681` | 95 | 40 | 55 arquivos apagados localmente, nenhum commitado |
| `plc47` | 1 | 1 | doc de edge functions |

Nenhuma dessas edições foi commitada nem chegou a PR — são rascunhos de checkout. Ainda assim, **nada
foi apagado**: cada árvore foi congelada com `git stash create` e enviada ao remoto como tag
`arquivo/dirty-20261209/<worktree>`.

## 4. Preservação no remoto

- `arquivo/wt-20261209/<worktree>` — 83 tags, o `HEAD` de cada worktree.
- `arquivo/dirty-20261209/<worktree>` — 5 tags, as árvores sujas.
- `arquivo/20261205/<branch>` — 23 tags da auditoria anterior.

Ou seja: dos ~80 worktrees, nenhum commit e nenhuma linha ficou só no disco.

## 5. Lacunas fechadas (índice `2026-11-29`)

`ADM-18`, `EDG-38`, `EDG-09`, `VAR-202`, `PLB-09`, `DOC-05` e `QA-01` passaram a `RESOLVIDA` no
`indice-lacunas.csv`, com a evidência no arquivo: componente/rota/migration que prova a entrega.

## 6. Continua aberto (fora desta auditoria)

- #834 e #833 — PRs de outro agente, verdes, não mergeadas por esta sessão (regra 2).
- #557 — dependabot codeql, CI vermelha.
- `QA-17` — homologação (projeto Supabase de QA, secrets `E2E_SUPABASE_*`); decisão e custo do dono, já
  corretamente `BLOQUEADA_EXTERNA` em `docs/pendencias/QA-17-*.md`.
- `EXT-MIG-1` — **RESOLVIDO em 10/12/2026** (verificado ao vivo, produção `cfmzkthhgliqelozlmwu`, só
  leitura): migrations `20261130130000` (tabela `industry_recommendations`) e `20261202143000`
  (retenção de alerta em `workspace_notifications`) estão em `supabase_migrations.schema_migrations`;
  função `cleanup_workspace_notification_alerts` existe; cron `workspace-notification-alert-retention`
  ativo (`17 4 * * *`). O gap de 05/12 (`auditoria-pendencias-2026-12-05/README.md:622`) foi fechado
  por outro agente ou pelo `apply-sicoob-migrations.yml` entre 05/12 e 10/12; não precisa de ação.

## 7. Componentes órfãos — 26, mapeados em 11/12/2026

Método: `grep -rlw <basename> src tests --include=*.ts --include=*.tsx`, excluindo o próprio arquivo.
Busca por nome parcial gera falso positivo massivo (a heurística anterior dizia 456); por palavra
inteira são **26** candidatos reais. Cada um foi lido e comparado com o equivalente montado hoje.
Nenhum foi excluído — órfão que representava trabalho inacabado foi **ligado a uma tela**; órfão que
era cópia de componente já montado permanece no repositório, sem uso, até revisão.

### 7.1 Ligados a uma tela nesta rodada

| Componente | Linhas | Veredito | Evidência |
| --- | --- | --- | --- |
| `OrderEmptyState` | 36 | **ligado** — PR #876 | `src/pages/sicoob/orders/OrdersPage.tsx`, `OrdersGrid`: vazio com botão "Limpar filtros" |
| `OrderSkeletonCard` | 26 | **ligado** — PR #876 | mesmo arquivo: carregamento com 6 cards reais no lugar de `<Card animate-pulse>` genérico |
| `AIOrderPredictor` | 94 | **ligado** — PR #873 | sinais de recompra na lista de pedidos do Sicoob |
| `GlobalMotionOverlay` | 17 | **ligado** — PR #877 | `MainLayout` `FloatingLayoutTools`; recebeu `aria-hidden="true"` (decorativo) |

### 7.2 Superado por componente já montado (dupla verdade evitada)

| Órfão | Linhas | Substituído por | Evidência |
| --- | --- | --- | --- |
| `GlobalSearch` | 529 | `GlobalSearchPalette` | `src/components/layout/Header.tsx` |
| `StatusTimeline` | 279 | `QuoteStatusTimeline`, `OrderAuditTimeline` | `src/components/quotes/`, `src/components/sicoob/orders/` |
| `CategorySelect` | 244 | `CategoryCascadeSelector` | `ProductFormStepContent.tsx:95` |
| `DynamicBreadcrumbs` | 204 | `PersistentBreadcrumbs` | `MainLayout.tsx` (`BreadcrumbBar`) |
| `ImageWithFallback` | 119 | `OptimizedImage` | `ProductCardImage.tsx` |
| `ItemsListEditor` | 104 | `DraggableQuoteItems` | `QuoteBuilderPage.tsx:129` |
| `QuoteItemsList` | 63 | `DraggableQuoteItems` | mesmo ponto |
| `FlowProgressBar` | 56 | `WizardStepIndicator` | `stepProgress` no wizard do simulador |
| `QuotePersonalizationSelector` | 54 | `QuoteProductCustomization` | `QuoteBuilderPage.tsx:129` |
| `QuoteFilters` | 52 | filtros da própria lista | `QuotesListPage`: busca fuzzy + status + ordenação + URL |
| `ProductVariations` | 48 | `ProductColorGrid` | wizard do simulador |
| `QuoteTemplatePicker` | 47 | `QuoteTemplateSelector` | `QuoteBuilderPage.tsx:78` + `state.applyTemplate` |
| `KitVisualComposition` | 47 | `KitCompositionCard` | `kit-summary/` |
| `QuoteMetricsDashboard` | 30 | KPIs da lista | `QuotesListPage.tsx` (`calculateKpis` + `QuotesKpis`) |
| `CategoryTreeNavigator` | 5 | alias de `CategoryTreeNavigation` | re-export, sem lógica própria |

### 7.3 Fora do escopo do portal ou já coberto pelo design system

| Órfão | Linhas | Motivo |
| --- | --- | --- |
| `BulkImportDialog` | 335 | grava no banco **externo** do fornecedor (`external-db-bridge`); `ProductsManager` é somente leitura por desenho |
| `GlassElements` | 215 | 8 componentes de vidro superados pelas classes do design system (`bg-background/70 backdrop-blur-lg` em `MainLayout`) |
| `VoiceOverlaySections` | 207 | nasceu junto do `GlobalSearch` antigo; nunca houve tela que o consumisse |
| `NicheRecommendationBadge` | 179 | dupla verdade: `industry_recommendations` + `useTechniqueRecommendations` já entregam a recomendação |
| `SortableColumnWrapper` | 79 | reordena **colunas** da tabela de comparação; exigiria refazer o JSX de cada coluna para mover produtos já listados lado a lado |
| `ThemeCustomization` | 61 | skin do mockup sem persistência nem tela; nenhum fluxo pedido usa |
| `SkeletonTransition` | 47 | utilitário cosmético de transição; sem consumidor, aguarda a próxima tela nova |

Nenhuma branch foi apagada nem arquivo removido nesta rodada. O que continua órfão está listado acima
com o motivo — para que o próximo agente não refaça a análise nem ligue a mesma coisa duas vezes.