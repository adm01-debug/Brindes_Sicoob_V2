# Órfãos de `src/` — auditoria de 17/12/2026

> **Desfecho (17/12/2026, re-scan em `aa1a181`):** a feature A2 foi ligada e mergeada
> (PR #1107); as contagens por categoria mudaram — veja a seção 7. As seções 1 a 6 abaixo
> são a medição original em `c9ff508`, preservada como estava quando a auditoria foi commitada.

Commit medido: `c9ff508`. Varredura e confirmação pelos scripts versionados do repositório
(`scripts/auditoria-orfaos/`), sem alterar código:

```bash
mkdir -p .orfaos
node scripts/auditoria-orfaos/scan.cjs . .orfaos/scan.json
node scripts/auditoria-orfaos/confirma.cjs .
node scripts/auditoria-orfaos/rotas.cjs .
```

## 1. Números

| métrica | valor |
|---|---|
| arquivos em `src/` | 2117 |
| testes e stories (fora do grafo de produção) | 1158 |
| alcançáveis a partir de `src/main.tsx` | 1929 |
| **órfãos** | **139** |
| órfãos com `export` | 136 |
| rotas registradas | 148 |
| rotas sem link/menu | 10 |

Alcance por tipo: codigo=1929, barrel=15, so_tipo=28.

### Por categoria

| categoria | o que é | nº |
|---|---|---|
| **A** | feature perdida — feita para uso e nunca ligada | 14 |
| **B** | duplicata/substituído — existe versão viva fazendo o mesmo | 87 |
| **C** | morto — sem propósito atual | 14 |
| **D** | intencional — barrel, `.d.ts`, shim de compatibilidade | 24 |

### Por pasta

| pasta | nº |
|---|---|
| `src/components/products` | 17 |
| `src/components/ui` | 13 |
| `src/components/admin` | 12 |
| `src/components/quotes` | 9 |
| `src/lib/personalization` | 8 |
| `src/hooks/gravacao` | 5 |
| `src/components/categories` | 4 |
| `src/components/effects` | 4 |
| `src/components/layout` | 4 |
| `src/components/pricing` | 4 |
| `src/components/search` | 4 |
| `src/components/common` | 3 |
| `src/components/filters` | 3 |
| `src/components/loading` | 3 |
| `src/components/navigation` | 3 |
| `src/components/personalization` | 2 |
| `src/components/sicoob` | 2 |
| `src/lib/validations` | 2 |
| `src/components/BridgeStatusBanner.tsx` | 1 |
| `src/components/LoadingScreen.tsx` | 1 |
| `src/components/audit` | 1 |
| `src/components/mobile` | 1 |
| `src/components/novelties` | 1 |
| `src/components/onboarding` | 1 |
| `src/components/product-registration` | 1 |
| `src/components/ramo-atividade` | 1 |
| `src/hooks/cart` | 1 |
| `src/hooks/orders` | 1 |
| `src/hooks/quotes` | 1 |
| `src/hooks/simulator` | 1 |
| `src/hooks/useAccessSecurity.ts` | 1 |
| `src/hooks/useCategoriesTree.ts` | 1 |
| `src/hooks/useColors.ts` | 1 |
| `src/hooks/useComparison.ts` | 1 |
| `src/hooks/useFavorites.ts` | 1 |
| `src/hooks/useInfiniteScroll.ts` | 1 |
| `src/hooks/useProdutoPersonalizacao.ts` | 1 |
| `src/hooks/useProdutoRamoAtividade.ts` | 1 |
| `src/hooks/useQuotes.ts` | 1 |
| `src/hooks/useRecentlyViewed.ts` | 1 |
| `src/hooks/useTechniquePricingOptions.ts` | 1 |
| `src/integrations/lovable` | 1 |
| `src/lib/export-collection-pdf.ts` | 1 |
| `src/lib/feature-flags.ts` | 1 |
| `src/lib/order-status-config.ts` | 1 |
| `src/pages/GestorApprovalsPage.tsx` | 1 |
| `src/types/browser.d.ts` | 1 |
| `src/types/gravacao-database.ts` | 1 |
| `src/types/index.ts` | 1 |
| `src/types/mockup.ts` | 1 |
| `src/types/product.ts` | 1 |
| `src/types/quote.ts` | 1 |
| `src/types/speech-recognition.d.ts` | 1 |
| `src/utils/resilience.ts` | 1 |
| `src/vite-env.d.ts` | 1 |

## 2. Diferença para a auditoria de 14/12/2026

A contagem e a lista de arquivos são as mesmas (139 órfãos). Mudaram **11 classificações**, por
releitura do código das duas pontas (órfão e versão viva alegada):

| arquivo | 14/12 | 17/12 | motivo |
|---|---|---|---|
| `src/components/categories/CategorySidebarPanel.tsx` | B | **A** | ver seção 4 |
| `src/components/categories/CategoryTreeNavigation.tsx` | B | **A** | ver seção 4 |
| `src/components/categories/CategoryTreeNavigator.tsx` | D | **A** | ver seção 4 |
| `src/components/categories/index.ts` | D | **A** | ver seção 4 |
| `src/hooks/useCategoriesTree.ts` | B | **A** | ver seção 4 |
| `src/lib/personalization/selectors.ts` | B | **A** | ver seção 4 |
| `src/lib/personalization/validators.ts` | B | **A** | ver seção 4 |
| `src/pages/GestorApprovalsPage.tsx` | B | **A** | ver seção 4 |
| `src/components/common/StatusTimeline.tsx` | B | **C** | ver seção 4 |
| `src/components/search/GlobalSearch.tsx` | B | **C** | ver seção 4 |
| `src/lib/personalization/services/pricing.service.ts` | B | **C** | ver seção 4 |

## 3. Rotas registradas sem link nem menu

| rota | registrada em | categoria |
|---|---|---|
| `/dev/challenge-examples` | `src/routes/config/admin.ts:150` | D (doc interativa de dev) |
| `/sicoob/qa/preflight` | `src/routes/config/dev.ts:9` | B (alias de rota linkada) |
| `/approve/:token` | `src/routes/config/public.ts:45` | B (alias de rota linkada) |
| `/dossie/:token` | `src/routes/config/public.ts:61` | B (alias de rota linkada) |
| `/public/colecao/:token` | `src/routes/config/public.ts:73` | B (alias de rota linkada) |
| `/public/orcamento/:token/aprovacao` | `src/routes/config/public.ts:77` | B (alias de rota linkada) |
| `/public/kit/:token` | `src/routes/config/public.ts:81` | B (alias de rota linkada) |
| `/public/comparativo/:token` | `src/routes/config/public.ts:85` | B (alias de rota linkada) |
| `/public/dossie/:token` | `src/routes/config/public.ts:89` | B (alias de rota linkada) |
| `/public/favoritos/:token` | `src/routes/config/public.ts:93` | B (alias de rota linkada) |

Nenhuma delas é feature perdida: nove são alias do mesmo componente de uma rota que tem link
(`/approve/:token` → `/proposta/:token`, `/public/*` → equivalentes sem prefixo,
`/sicoob/qa/preflight` → `/admin/qa/preflight`) e `/dossie/:token` é gerada por template string em
`src/components/bi/ShareDossierButton.tsx:24` (falso positivo do regex do `rotas.cjs`).

## 4. Features A — o que é, por que é perdida, onde liga

### A1. Importação em massa de produtos (CSV/XLSX) — 6 arquivos — **BLOQUEADO**

`src/components/admin/products/BulkImportDialog.tsx` + `bulk-import/{StepUpload,StepMapping,StepPreview,StepComplete,types}.ts(x)`.

Interface completa (parser real por `import('@e965/xlsx')` em `StepUpload.tsx:43`, mapeamento de
colunas, validação, relatório de erros em CSV). A gravação não tem destino válido:
`BulkImportDialog.tsx:250` → `src/lib/external-db/batch-import.ts:84-90` manda
`{table:'products', operation:'batch_insert'}`; `supabase/functions/_shared/external-read-only.ts:5`
só aceita `select`/`ping`/`rpc`/`batch` de selects; `supabase/functions/external-db-bridge/index.ts:505-506` (`return` em `:506`)
devolve `403 CATALOG_READ_ONLY`.

**BLOQUEADO por AGENTS.md** (seção Banco): "NÃO escrever no catálogo externo `doufsxqlfjyuvxuezpln`
(somente leitura imposta por código)". As saídas — criar `public.products` com RLS no projeto
oficial, ou liberar `batch_insert` no catálogo — são DDL em produção / mudança de perímetro, decisão
do dono, já registrada em `PENDENCIAS.md:803-806`.

### A2. Navegação em árvore de categorias — 5 arquivos — **LIGAR**

`src/components/categories/{CategorySidebarPanel,CategoryTreeNavigation,CategoryTreeNavigator,index}`
+ `src/hooks/useCategoriesTree.ts`.

A auditoria de 14/12 chamou de duplicata do `ExternalCategoryFilter`. **Não é**: lê outra fonte e
entrega outra interação.

| | órfão | vivo (`ExternalCategoryFilter.tsx`) |
|---|---|---|
| fonte | view `categories_tree_visual` via edge `external-db-bridge` (`useCategoriesTree.ts:75`) | tabela `categories` (`useExternalCategoriesQuery.ts:40`) |
| interação | drill-down mono-seleção em painel lateral | checkbox multi-seleção |
| breadcrumb do caminho até a raiz | `useCategoriesTree.ts:202-217` + `CategorySidebarPanel.tsx:80-83` | não tem |
| expandir/colapsar tudo | `CategorySidebarPanel.tsx:135-136` | não tem |
| caminho visual nos resultados de busca (`tree_structure`) | `CategorySidebarPanel.tsx:87` | não tem |
| estatística "N categorias / M níveis / R raízes" | `useCategoriesTree.ts:229-233` | não tem |
| contagem de produtos por nó | não tem | `ExternalCategoryFilter.tsx:51-53` |

Infra confirmada, nada falta no banco: a view existe no catálogo
(`information_schema.tables` → `categories_tree_visual` = `VIEW`, 531 linhas) e está na allowlist do
bridge (`src/lib/external-db/tables.ts:135`, `supabase/functions/_shared/external-db-config.ts:106`);
os 531 `id` da view casam 1:1 com `public.categories.id`, então a seleção alimenta direto
`filters.categories` (UUID) de `FilterPanel.tsx:102-103`. `category_icons` existe no projeto oficial
com RLS ligada e 4 policies (0 linhas ativas hoje — o ícone simplesmente não aparece,
`CategorySidebarPanel.tsx:57` já trata).

Onde liga: coluna esquerda de `src/pages/FiltersPage.tsx` (rota `/produtos`), ao lado do
`FilterPanel`, emitindo `onSelectCategory` para `state.handleFilterChange({...filters, categories})`.

### A3. Auditoria de aprovações de pedido + export CSV — 1 arquivo — **parcial**

`src/pages/GestorApprovalsPage.tsx` (não confundir com a tela viva
`src/pages/sicoob/GestorApprovalsPage.tsx`, rota `/gestor/aprovacoes`).

As duas telas operam em modelos diferentes: a órfã lê `orders` com `status='enviado_gestor'`
(`GestorApprovalsPage.tsx:53-58`), modelo que segue **vivo** (`src/constants/orders.ts:5`,
`src/components/orders/ApprovalKanbanBoard.tsx:23`, montado em `/gestor/compras`); a viva lê
`sicoob_orders` pelo `sicoobApprovalService`.

O que só existe na órfã e em nenhuma outra tela: aba **Auditoria** sobre `order_approval_history`
com join a `profiles` (`GestorApprovalsPage.tsx:66-108`) e **Exportar CSV** com `subtotal_at_time` /
`threshold_at_time` (`:110-139`). A tabela é escrita em produção (`src/services/OrderService.ts:444`),
existe no projeto oficial com RLS ligada e 2 policies, e hoje só é lida pedido a pedido
(`src/components/orders/OrderStatusTimeline.tsx:36`). `/gestor/auditoria` usa outra tabela
(`sicoob_manager_audit`, `src/pages/sicoob/GestorAuditPage.tsx:25`).

Ressalva: a aba "Canais" da órfã é **mock** — `Switch defaultChecked` sem estado (`:373`, `:380`) e
input de webhook sem `onChange` (`:384`). Essa parte é descartável: a versão real e persistida já
existe em `ManagerNotificationChannelsCard.tsx:17`.

### A4. Pré-validação de gravação com avisos — 1 arquivo

`src/lib/personalization/validators.ts`. A versão viva alegada (`rpc-validator.ts:145` +
`rpc-contracts.ts:23`) valida **forma do payload RPC**, não regra de negócio. Sem par vivo:
`validateTableForParams` (`:94`), `validateQuantityRange` (`:155`), `validateColors` (`:204`),
`validateArea` (`:234`), com avisos tipados `EXCEEDS_MAX_COLORS` / `EXCEEDS_MAX_WIDTH` /
`EXCEEDS_MAX_AREA` (`:38,55,64,77`). Hoje o único aviso vivo é **pós-RPC** e só de dimensão
(`ConfigurationPanelV6.tsx:115`). São funções puras sobre dados em memória — nenhuma dependência de
tabela, coluna ou edge. Hardcode a resolver antes de ligar: percentuais fixos em
`validators.ts:300-313` (`calculateHandlingCost`, +25% por posição, ×2 frágil) sem fonte em tabela.

### A5. Ranking ponderado de tabela de preço — 1 arquivo

`src/lib/personalization/selectors.ts`. `selectBestTable` (`:64`) de fato duplica
`priceTable.repository.ts:61`, mas o arquivo é maior: `calculateTableScore` (`:236-265`, pontua
ativo/nome/proximidade de cores/dimensões) e `rankTablesByCriteria` (`:270`) não têm par vivo — o
vivo só pega "a primeira tabela que cabe", sem desempate. Trocar a heurística muda **qual preço o
cliente vê**: é decisão de negócio do dono, não de agente (AGENTS.md: "trade-off de negócio").
Hardcode: pesos fixos em `:248-264`, fallback `[1,10,50,100,500]` em `:223`.

## 5. NÃO VERIFICADO

- Autoria/commit de criação dos arquivos: o clone desta sessão é raso
  (`git rev-parse --is-shallow-repository` = `true`), então `git log` por arquivo não alcança o
  commit original. Os campos `criado_em` do inventário de 14/12 foram mantidos como estavam.
- `src/hooks/useProdutoPersonalizacao.ts:12`: se a RPC `fn_get_product_customization_options`
  devolve o campo `description` da localização. Não li o shape de `CustomizationOptionsResponse`.
- Comportamento em runtime das telas B: a comparação foi feita por leitura de código, não por
  execução das duas versões lado a lado.

## 6. Inventário completo (139 arquivos)

| arquivo | cat | exports | importado por | versão viva / evidência | destino |
|---|---|---|---|---|---|
| `src/components/admin/products/bulk-import/StepComplete.tsx` | A | StepImporting, StepComplete | `src/components/admin/products/BulkImportDialog.tsx` | nenhuma | ligar junto com BulkImportDialog em src/components/admin/ProductsManager.tsx após decisão do dono |
| `src/components/admin/products/bulk-import/StepMapping.tsx` | A | StepMapping | `src/components/admin/products/BulkImportDialog.tsx` | nenhuma | ligar junto com BulkImportDialog em src/components/admin/ProductsManager.tsx após decisão do dono |
| `src/components/admin/products/bulk-import/StepPreview.tsx` | A | StepPreview | `src/components/admin/products/BulkImportDialog.tsx` | nenhuma | ligar junto com BulkImportDialog em src/components/admin/ProductsManager.tsx após decisão do dono |
| `src/components/admin/products/bulk-import/StepUpload.tsx` | A | StepUpload | `src/components/admin/products/BulkImportDialog.tsx` | nenhuma | ligar junto com BulkImportDialog em src/components/admin/ProductsManager.tsx após decisão do dono |
| `src/components/admin/products/bulk-import/types.ts` | A | Step, SpreadsheetCell, SpreadsheetRow, TargetFieldKey | `src/components/admin/products/BulkImportDialog.tsx` `src/components/admin/products/bulk-import/StepComplete.tsx` `src/components/admin/products/bulk-import/StepMapping.tsx` `src/components/admin/products/bulk-import/StepPreview.tsx` `src/components/admin/products/bulk-import/StepUpload.tsx` | nenhuma | ligar junto com BulkImportDialog (faz parte da feature) |
| `src/components/admin/products/BulkImportDialog.tsx` | A | BulkImportDialog | — | nenhuma (não existe importação em massa viva; ProductsManager.tsx:2/171 é somente leitura do catálogo mestre) | ligar em src/components/admin/ProductsManager.tsx (aba Produtos de /admin/cadastros, AdminCadastrosPage.tsx:99) SOMENTE após o dono decidir o destino de gravação (PENDENCIAS.md:803-806) |
| `src/components/categories/CategorySidebarPanel.tsx` | A | CategorySidebarPanel, default | `src/components/categories/index.ts` | src/components/filters/ExternalCategoryFilter.tsx:25, usado em src/components/filters/FilterPanel.tsx:101 | só relatório |
| `src/components/categories/CategoryTreeNavigation.tsx` | A | CategoryTreeNavigation, default | `src/components/categories/CategoryTreeNavigator.tsx` `src/components/categories/index.ts` | src/components/filters/ExternalCategoryFilter.tsx:25 (buildCategoryTree + busca em :97 + ícones via useCategoryIcons :113), renderizado em src/components/filters/FilterPanel.tsx:101 e src/components/inventory/StockFilterToolbar.tsx:23 | só relatório |
| `src/components/categories/CategoryTreeNavigator.tsx` | A |  | — | src/components/filters/ExternalCategoryFilter.tsx:25 | só relatório |
| `src/components/categories/index.ts` | A |  | — | N/A (barrel) | só relatório |
| `src/hooks/useCategoriesTree.ts` | A | CategoryTreeItem, CategoryNode, CategoryOption, useCategoriesTree | `src/components/categories/CategorySidebarPanel.tsx` `src/components/categories/CategoryTreeNavigation.tsx` | src/hooks/useExternalCategoriesQuery.ts + src/hooks/useCategoryIcons.ts:14, consumidos em src/components/filters/ExternalCategoryFilter.tsx:10-11 e :113 | só relatório |
| `src/lib/personalization/selectors.ts` | A | selectBestTable, filterTablesByTechnique, groupTablesByTechnique, filterTechniquesByCategory | `src/lib/personalization/index.ts` | src/lib/personalization/repositories/priceTable.repository.ts:61 (selectBestTable local, chamado em :162) | só relatório |
| `src/lib/personalization/validators.ts` | A | validateTableForParams, validateTechniqueForParams, validateQuantityRange, validateQuantity | `src/lib/personalization/index.ts` `src/lib/personalization/services/pricing.service.ts` | src/hooks/useCustomizationPrice.ts:10-11 (validateRpcPayload + PRICE_CONTRACT de src/lib/personalization/rpc-validator.ts e rpc-contracts.ts) | só relatório |
| `src/pages/GestorApprovalsPage.tsx` | A | default | — | src/pages/sicoob/GestorApprovalsPage.tsx:27 (rota em src/routes/config/sicoob-rbac.ts:22; aprovação via src/services/sicoob/approvalService.ts com RPC; canais reais em ManagerNotificationChannelsCard, linha 203) | só relatório |
| `src/components/admin/personalization/GroupInheritance.tsx` | B | GroupInheritance | `src/components/admin/ProductPersonalizationManager.tsx` | src/components/admin/personalization-manager/GroupInheritanceSection.tsx:30 | só relatório |
| `src/components/admin/personalization/ProductSelector.tsx` | B | ProductSelector | `src/components/admin/ProductPersonalizationManager.tsx` | src/components/admin/personalization-manager/ProductSelector.tsx:26 | só relatório |
| `src/components/admin/personalization/usePersonalizationData.ts` | B | Product, ProductGroup, ProductGroupMember, Component | `src/components/admin/ProductPersonalizationManager.tsx` `src/components/admin/personalization/GroupInheritance.tsx` `src/components/admin/personalization/ProductSelector.tsx` | src/components/admin/personalization-manager/usePersonalizationManager.ts:21 | só relatório |
| `src/components/admin/ProductPersonalizationManager.tsx` | B | ProductPersonalizationManager | — | src/components/admin/personalization-manager/ProductPersonalizationManager.tsx:140 (renderizado em src/pages/EngravingRegistrationPage.tsx:63) | só relatório |
| `src/components/admin/products/CategorySelect.tsx` | B | CategorySelect | — | src/components/admin/products/ProductFormStepContent.tsx:95 (CategoryCascadeSelector) | só relatório |
| `src/components/common/ImageWithFallback.tsx` | B | ImageWithFallback | — | src/components/common/OptimizedImage.tsx:104 | só relatório |
| `src/components/effects/MiniConfetti.tsx` | B | MiniConfetti | `src/components/effects/SuccessCelebration.tsx` `src/components/effects/index.ts` | src/components/mockup/MockupResultCard.tsx:48 e src/pages/KitBuilderPage.tsx:259 (canvas-confetti) | só relatório |
| `src/components/effects/SuccessCelebration.tsx` | B | SuccessCelebration | `src/components/effects/index.ts` | src/pages/KitBuilderPage.tsx:259; src/components/mockup/MockupResultCard.tsx:48 | só relatório |
| `src/components/filters/FilterSection.tsx` | B | FilterSection | — | src/components/filters/filter-panel/FilterSection.tsx:78, renderizado em src/components/filters/FilterPanel.tsx:75 | só relatório |
| `src/components/filters/SavedFilters.tsx` | B | SavedFilter, SavedFiltersProps, useSavedFilters, SavedFilters | `src/components/filters/index.ts` | src/components/filters/FilterPresets.ts:27 (useFilterPresets) + src/components/filters/PresetsBar.tsx:57 usado em src/pages/FiltersPage.tsx:320; chips ativos em src/components/catalog/CatalogActiveFilters.tsx | só relatório |
| `src/components/layout/PanelComponents.tsx` | B | SidePanel, CollapsibleSidebar, ResizablePanelGroup, ExpandablePanel | `src/components/layout/index.ts` | src/components/ui/sheet.tsx (painel lateral), src/components/ui/sidebar.tsx (sidebar colapsável), src/components/ui/collapsible.tsx (painel expansível), todos vivos | só relatório |
| `src/components/loading/SkeletonShimmer.tsx` | B | SkeletonShimmer, TextSkeleton, CardSkeleton, TableRowSkeleton | `src/components/loading/index.ts` | src/components/common/ContextualSkeleton.tsx:118 e src/components/ui/skeleton.tsx:23 | só relatório |
| `src/components/LoadingScreen.tsx` | B |  | — | src/components/layout/SkeletonLoaders.tsx:338 (getFallback, usado como fallback do Suspense das rotas em src/App.tsx:53) | só relatório |
| `src/components/navigation/Breadcrumbs.tsx` | B | BreadcrumbItem, Breadcrumbs, useBreadcrumbs | `src/components/layout/PageHeader.tsx` | src/components/common/PersistentBreadcrumbs.tsx:101 (montado em src/components/layout/MainLayout.tsx:271) | só relatório |
| `src/components/navigation/DynamicBreadcrumbs.tsx` | B | DynamicBreadcrumbs, CompactBreadcrumbs | — | src/components/common/PersistentBreadcrumbs.tsx:101 (montado em src/components/layout/MainLayout.tsx:271) | só relatório |
| `src/components/navigation/FlowProgressBar.tsx` | B | FlowProgressBar | — | src/components/simulator/wizard/WizardStepIndicator.tsx:48,69 (usado em src/pages/SimuladorWizard.tsx:13). Também há os steppers vivos src/components/quotes/QuoteBuilderStepper.tsx e src/components/admin/products/HorizontalStepper.tsx | só relatório |
| `src/components/novelties/NoveltiesSection.tsx` | B | NoveltiesSection | — | src/pages/NoveltiesPage.tsx:40 + src/components/novelties/NoveltyProductGrid.tsx:479 | só relatório |
| `src/components/personalization/TechniqueSelector.tsx` | B | TechniqueSelector | `src/components/personalization/index.ts` | src/components/personalization/TechniqueSLACard.tsx:216 (mesma query personalization_techniques :227 e mesmo filtro SLA :81-85), renderizado em src/pages/ProductDetail.tsx:325; seletor por produto vivo em src/components/pricing/simulator/TechniqueSelector.tsx via src/components/pricing/ProductPriceSimulator.tsx:13 | só relatório |
| `src/components/pricing/simulator/PriceResultV51.tsx` | B | PriceResultV51, QuoteCodeBadge | `src/components/pricing/simulator/index.ts` | src/components/simulator/wizard/ComparisonCard.tsx:36 (budgetCode, 'Faturamento mínimo aplicado', faixa, setup), renderizado por src/components/simulator/wizard/StepComparison.tsx:18 | só relatório |
| `src/components/pricing/simulator/QuantityAndResult.tsx` | B | QuantityAndResult | `src/components/pricing/simulator/index.ts` | src/components/pricing/simulator/MultiEngravingResult.tsx:75, renderizado em src/components/pricing/ProductPriceSimulator.tsx:166 (etapa 'Quantidade e Resultado') na rota de src/pages/PriceSimulatorPage.tsx:46 | só relatório |
| `src/components/pricing/simulator/StepIndicator.tsx` | B | StepIndicator | `src/components/pricing/simulator/index.ts` | src/components/simulator/wizard/WizardStepIndicator.tsx (renderizado em src/pages/SimuladorWizard.tsx:225) | só relatório |
| `src/components/products/customization/ConfigurationPanel.tsx` | B | ConfigurationPanel | `src/components/products/customization/LocationCard.tsx` | src/components/products/customization/ConfigurationPanelV6.tsx (renderizado em src/components/products/customization/LocationPanel.tsx:61) | só relatório |
| `src/components/products/customization/LocationCard.tsx` | B | LocationGroupData, LocationCard | `src/components/products/customization/index.ts` | src/components/products/customization/LocationPanel.tsx (importado em src/components/products/ProductCustomizationOptions.tsx:16 e usado na :83) | só relatório |
| `src/components/products/customization/TechniqueOption.tsx` | B | TechniqueOptionProps, TechniqueOption | `src/components/products/customization/LocationCard.tsx` `src/components/products/customization/index.ts` | src/components/products/customization/TechniqueCard.tsx (usado pelo LocationPanel.tsx vivo) | só relatório |
| `src/components/products/customization/VariationSelector.tsx` | B | VariationSelector | `src/components/products/customization/LocationCard.tsx` | src/components/products/customization/LocationPanel.tsx:21 (groupByGrupo + seleção de técnica) | só relatório |
| `src/components/products/EnhancedProductCard.tsx` | B | EnhancedProductCard | `src/components/products/index.ts` | src/components/products/ProductCard.tsx:42-44,270,326, renderizado por src/components/products/ProductGrid.tsx:1 e VirtualizedProductGrid.tsx:6. Tem favoritar e comparar com desfazer, QuickAddToQuote e ProductQuickView. | só relatório |
| `src/components/products/KitVisualComposition.tsx` | B | KitItem, KitVisualComposition | — | src/components/kit-builder/KitSummary.tsx:55 (KitCompositionCard) | só relatório |
| `src/components/products/ProductHoverPreview.tsx` | B | ProductHoverPreview | `src/components/products/index.ts` | src/components/products/ProductCard.tsx:326 (ProductQuickView, visualização rápida aberta pelo card) e ProductCard.tsx:249 (prazo no card). | só relatório |
| `src/components/products/ProductIntelligence.tsx` | B | ProductIntelligence | `src/components/products/index.ts` | src/pages/ProductDetail.tsx:380 (FrequentlyBoughtTogetherCard, os 'comprados juntos'), :349 (IntelligenceBadges) e :391 (SalesHistoryChart). | só relatório |
| `src/components/products/ProductVariations.tsx` | B | ProductVariation, ProductVariations | — | src/components/products/ProductColorSelector.tsx:85; src/components/simulator/wizard/ProductColorGrid.tsx:17 | só relatório |
| `src/components/products/RecentlyViewedBar.tsx` | B | RecentlyViewedBar | `src/components/products/index.ts` | src/components/products/RecentlyViewedPopover.tsx:30, com o mesmo store e as mesmas ações de remover e limpar, montado em src/components/catalog/CatalogHeader.tsx:152, que src/pages/Index.tsx:8 renderiza. | só relatório |
| `src/components/products/RelatedProducts.tsx` | B | RelatedProducts, RecommendedProducts | `src/components/products/index.ts` | src/pages/ProductDetail.tsx:384 (SimilarProducts, seção 'Similares' em :364, alimentada por useSimilarProducts em :214). | só relatório |
| `src/components/products/zoomable-gallery/GalleryThumbnails.tsx` | B | GalleryThumbnails, FullscreenThumbnails, BlurThumb | `src/components/products/ZoomableGallery.tsx` | src/components/products/gallery/GalleryFullscreen.tsx:98 e :144 (miniaturas da galeria viva). | só relatório |
| `src/components/products/zoomable-gallery/GalleryToolbar.tsx` | B | GalleryToolbar | `src/components/products/ZoomableGallery.tsx` | src/components/products/ProductGallery.tsx:76-81 (overlays de rotacionar, maximizar e navegar). | só relatório |
| `src/components/products/zoomable-gallery/useGalleryZoom.ts` | B | useGalleryZoom | `src/components/products/ZoomableGallery.tsx` | src/components/products/ProductGallery.tsx:97,104,111-112 (zoom, pan, rotação e reset dentro da galeria viva). | só relatório |
| `src/components/products/ZoomableGallery.tsx` | B | ZoomableGallery | `src/components/products/index.ts` | src/components/products/ProductGallery.tsx:111-112 (zoom) e :6 (GalleryFullscreen), renderizado em src/pages/product-detail/ProductDetailHeroSections.tsx:113. | só relatório |
| `src/components/quotes/ClientPicker.tsx` | B | ClientData, ClientPicker | — | src/components/quotes/QuoteClientSelector.tsx:16 (usado em src/pages/QuoteBuilderPage.tsx:24) | só relatório |
| `src/components/quotes/ItemsListEditor.tsx` | B | QuoteItemRow, ItemsListEditor | — | src/pages/QuoteBuilderPage.tsx:129 (DraggableQuoteItems, com quantidade, preço, remover e personalização). | só relatório |
| `src/components/quotes/OneClickReorderQuote.tsx` | B | OneClickReorderQuote | `src/components/quotes/QuoteCard.tsx` | src/pages/QuoteViewPage.tsx:83 (DropdownMenuItem Duplicar > reorderQuote) e src/pages/QuotesListPage.tsx:600 | só relatório |
| `src/components/quotes/QuoteCard.tsx` | B | QuoteCardData, QuoteCard | — | src/components/quotes/QuoteKanbanBoard.tsx:427 | só relatório |
| `src/components/quotes/QuoteFilters.tsx` | B | QuoteFiltersValue, QuoteFilters | — | src/pages/QuotesListPage.tsx:495-507 | só relatório |
| `src/components/quotes/QuoteItemsList.tsx` | B | QuoteItemsList | — | src/pages/QuoteBuilderPage.tsx:129 usa DraggableQuoteItems diretamente (import em QuoteBuilderPage.tsx:29) | só relatório |
| `src/components/quotes/QuoteMetricsDashboard.tsx` | B | QuoteMetricsDashboard | — | src/pages/QuotesDashboardPage.tsx:408-436 (StatCards) com métricas de src/pages/quotes-dashboard/useQuotesDashboard.ts:141, rota /orcamentos/dashboard em src/routes/config/quotes.ts:14 | só relatório |
| `src/components/quotes/QuotePersonalizationSelector.tsx` | B | QuotePersonalizationSelector | — | src/components/quotes/QuoteProductCustomization.tsx:15 (importado em src/pages/QuoteBuilderPage.tsx:23) | só relatório |
| `src/components/quotes/QuoteTemplatePicker.tsx` | B | QuoteTemplatePicker | — | src/components/quotes/QuoteTemplateSelector.tsx:30 (montado em src/pages/QuoteBuilderPage.tsx:78) | só relatório |
| `src/components/search/SearchWithSuggestions.tsx` | B | SearchWithSuggestions | `src/components/search/index.ts` | src/components/search/SmartSearchInput.tsx:588 (usado em src/components/catalog/CatalogHeader.tsx:2 e src/pages/FiltersPage.tsx:26) | só relatório |
| `src/components/search/voice/VoiceOverlaySections.tsx` | B | VoiceSuggestions, VoiceTextInput, VoiceOverlayFooter | — | src/components/search/voice/VoiceSuggestionsPanel.tsx:164 (usado em src/components/search/VoiceSearchOverlay.tsx:17) | só relatório |
| `src/components/sicoob/orders/OrderAuditTimeline.tsx` | B | OrderAuditTimeline | — | src/components/orders/OrderAuditTimeline.tsx:21 (em OrderDetailSheet.tsx:46) e src/pages/OrderAuditPage.tsx:20 (rota src/App.tsx:175) | só relatório |
| `src/components/sicoob/orders/OrderHistoryDiff.tsx` | B | OrderHistoryDiff | `src/components/sicoob/orders/OrderAuditTimeline.tsx` | src/components/orders/OrderAuditTimeline.tsx:127 | só relatório |
| `src/components/ui/carousel.tsx` | B | CarouselApi, Carousel, CarouselContent, CarouselItem | `src/components/ui/index.ts` | src/components/cms/BannerCarousel.tsx:11 (BannerCarousel com embla-carousel-react, usado em src/pages/Index.tsx:15) | só relatório |
| `src/components/ui/DataCard.tsx` | B | DataCard, DataCardGrid, MiniStatCard | `src/components/ui/index.ts` | src/components/ui/StatCard.tsx:134 (MiniStatCard) + src/components/ui/KpiCard.tsx (usado em src/components/intelligence/IntelligenceKPICards.tsx:5) | só relatório |
| `src/components/ui/FocusTrap.tsx` | B | FocusTrap, useFocusTrap, AccessibleModal | `src/components/ui/index.ts` | src/components/ui/dialog.tsx:30 (Radix Dialog com focus trap nativo); src/components/a11y/AccessibilityProvider.tsx:168 (useFocusTrap) — vivacidade do a11y NÃO VERIFICADA | só relatório |
| `src/components/ui/input-otp.tsx` | B | InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator | `src/components/ui/index.ts` | src/components/security/MfaChallengeDialog.tsx:42 (Input para código TOTP) | só relatório |
| `src/components/ui/LoadingButton.tsx` | B | LoadingButton, IconButton | `src/components/ui/index.ts` | src/components/ui/button.tsx + Loader2 inline (ex. src/components/auth/StepUpAuthDialog.tsx:84) | só relatório |
| `src/components/ui/LoadingScreen.tsx` | B | default | `src/components/LoadingScreen.tsx` | src/components/layout/SkeletonLoaders.tsx:338 via src/App.tsx:53 | só relatório |
| `src/components/ui/LoadingState.tsx` | B | LoadingState, LoadingSkeleton, LoadingCard, LoadingTable | `src/components/ui/index.ts` | src/components/ui/skeleton.tsx (110 importadores em src) | só relatório |
| `src/components/ui/pagination.tsx` | B | Pagination, PaginationContent, PaginationEllipsis, PaginationItem | `src/components/ui/index.ts` | src/components/admin/common/AdminDataTable.tsx:195 | só relatório |
| `src/components/ui/Sparkline.tsx` | B | Sparkline | `src/components/ui/index.ts` | src/components/products/ProductSparkline.tsx:125 (usado em src/components/products/ProductCard.tsx:23); src/components/compare/PriceSparkline.tsx:73 | só relatório |
| `src/components/ui/StatusBadge.tsx` | B | StatusBadge, mapToStatus | `src/components/ui/index.ts` | src/components/sicoob/orders/OrderStatusBadge.tsx:9; src/components/sicoob/SicoobStatusBadge.tsx:13 | só relatório |
| `src/hooks/cart/useCart.ts` | B | CartItem, AddToCartInput, useCart | `src/hooks/index.ts` | src/hooks/useSellerCarts.ts:72 (seller_cart_items) via src/contexts/SellerCartContext.tsx:43 (SellerCartProvider em src/components/layout/MainLayout.tsx:31) | só relatório |
| `src/hooks/gravacao/gravacao-constants.ts` | B | TECHNIQUE_COLORS, TECHNIQUE_ICONS, AREA_SHAPES, QUANTITY_TIERS_REFERENCE | `src/hooks/useGravacaoV2.ts` | src/types/gravacao.ts:176 (TECHNIQUE_COLORS) e :198 (TECHNIQUE_ICONS); src/components/admin/products/sections/engraving/types.ts:114-119 (getTechniqueIcon/getTechniqueColor, usados em ProductEngravingSection.tsx:221); src/lib/personalization/calculators.ts:91 (findPriceTier) | só relatório |
| `src/hooks/gravacao/index.ts` | B |  | — | src/hooks/tecnicas/index.ts:16-27 (useTecnicasList, useTecnicaMutations), em uso | só relatório |
| `src/hooks/gravacao/useTecnicasGravacao.ts` | B | useTecnicasGravacao, useTecnicaGravacao | `src/hooks/gravacao/index.ts` | src/hooks/tecnicas/useTecnicasList.ts:152 (leitura de tecnica_gravacao) e src/hooks/tecnicas/useTecnicaMutations.ts:15; repositório src/lib/personalization/repositories/technique.repository.ts:161 | só relatório |
| `src/hooks/gravacao/useVariantesGravacao.ts` | B | useVariantesGravacao | `src/hooks/gravacao/index.ts` | src/lib/personalization/repositories/technique.repository.ts:6 e :161 (tecnica_gravacao / tecnica_gravacao_variante), consumido por src/hooks/tecnicas/ | só relatório |
| `src/hooks/orders/useOrderHistory.ts` | B | useOrderHistory | `src/hooks/index.ts` | src/hooks/orders/extensions/useOrderAudit.ts:43 (via src/services/OrderService.ts:355) | só relatório |
| `src/hooks/quotes/usePendingQuotesCount.ts` | B | usePendingQuotesCount | `src/hooks/index.ts` | src/pages/quotes-dashboard/useQuotesDashboard.ts:161 (badge da sidebar em src/components/layout/SidebarReorganized.tsx:734) | só relatório |
| `src/hooks/useComparison.ts` | B | useComparison | — | src/stores/useComparisonStore.ts:83 | só relatório |
| `src/hooks/useFavorites.ts` | B | FavoriteItem, useFavorites | `src/tests/hooks/useFavorites.test.ts` | src/stores/useFavoritesStore.ts:5,15 (mesma STORAGE_KEY, FavoriteItem com variante), consumido em src/pages/FavoritesPage.tsx:5,211. | só relatório |
| `src/hooks/useInfiniteScroll.ts` | B | useInfiniteScroll | — | src/components/dashboard/widget-filters/useInfiniteScroll.ts:9 | só relatório |
| `src/hooks/useProdutoPersonalizacao.ts` | B | ComponentLocation, ComponentWithLocations, useProdutoPersonalizacao | — | src/components/products/ProductPersonalizationRules.tsx:170-200 (product_components em :177 + RPC fn_get_product_customization_options), renderizado em src/components/products/ProductQuickActions.tsx:56; CRUD admin em src/components/admin/personalization-manager/usePersonalizationManager.ts:101-113 | só relatório |
| `src/hooks/useProdutoRamoAtividade.ts` | B | ProdutoRamo, useProdutoRamoAtividade | — | src/services/ramoAtividadeService.ts:233 (usado em src/components/admin/products/ProductRamosSection.tsx:118) | só relatório |
| `src/hooks/useRecentlyViewed.ts` | B | useRecentlyViewed | — | src/stores/useRecentlyViewedStore.ts, consumido direto em src/components/products/RecentlyViewedPopover.tsx:7,32, src/components/products/RecentlyViewedBar.tsx:39 e src/pages/ProductDetail.tsx:211,238 (addToRecentlyViewed) | só relatório |
| `src/hooks/useTechniquePricingOptions.ts` | B | ColorOption, SizeOption, TechniquePricingInfo, useTechniquePricingOptions | — | src/hooks/tecnicas/useTabelasPreco.ts:78 (useTabelasPorTecnica) | só relatório |
| `src/integrations/lovable/index.ts` | B | lovable | — | src/components/auth/GoogleLoginButton.tsx:91 (usado em src/pages/Auth.tsx:13) | só relatório |
| `src/lib/export-collection-pdf.ts` | B | exportCollectionPDF | — | src/components/collections/ExportCollectionButton.tsx:201 (PDF da coleção, usado em src/components/collections/CollectionDetailHeader.tsx:85) | só relatório |
| `src/lib/feature-flags.ts` | B | FeatureFlag, isFeatureEnabled, setFeatureFlag, getAllFlags | — | src/lib/system-features.ts:29 (SYSTEM_FEATURES, lido de system_settings; usado por useSystemFeature no MainLayout segundo DOC-37). | só relatório |
| `src/lib/order-status-config.ts` | B | OrderStatus, OrderStatusConfig, ORDER_STATUS_CONFIG, getOrderStatusLabel | `src/lib/index.ts` | src/constants/orders.ts:3-40 (ORDER_STATUS_FLOW/LABELS/COLORS), usado em src/hooks/orders/useOrders.ts e src/components/orders/OrderTrackingTimeline.tsx | só relatório |
| `src/lib/personalization/adapters/print-area.adapter.ts` | B | NormalizedPrintAreaRow, adaptPrintAreaRow, adaptPrintAreaRows | `src/lib/personalization/adapters/index.ts` | src/lib/personalization/adapters/raw-row.adapter.ts:196 (adaptPrintAreaTechniqueRows), usado em src/lib/fetch-print-areas.ts:65 | só relatório |
| `src/lib/personalization/calculators.ts` | B | calculatePrice, findPriceTier, adjustPriceByColors, adjustPriceByArea | `src/lib/personalization/index.ts` `src/lib/personalization/services/pricing.service.ts` | src/hooks/gravacao/gravacao-constants.ts:131 (findPriceTier vivo, usado por src/hooks/useGravacaoV2.ts:18) e src/hooks/useCustomizationPrice.ts:41 (preço por RPC) | só relatório |
| `src/lib/personalization/repositories/technique.repository.ts` | B | TechniqueFilters, TechniqueOrderBy, TechniqueQueryOptions, findAll | `src/lib/personalization/index.ts` `src/lib/personalization/repositories/index.ts` | src/hooks/tecnicas/useTecnicasList.ts:152 (lê tecnica_gravacao) via src/hooks/useTecnicasUnificadas.ts:66-67, consumido por src/components/admin/TechniquesManager.tsx:8 (rota EngravingRegistrationPage.tsx:9) | só relatório |
| `src/lib/validations/authSchema.ts` | B | loginSchema, signupSchema, forgotPasswordSchema, resetPasswordSchema | `src/lib/validations/index.ts` | src/lib/auth/login-validation.ts (usado em src/pages/Auth.tsx:25); src/components/auth/ForgotPasswordForm.tsx:12; src/pages/ResetPassword.tsx:16 | só relatório |
| `src/lib/validations/goalSchema.ts` | B | salesGoalSchema, SalesGoalFormData | `src/lib/validations/index.ts` | src/components/goals/SalesGoalsCard.tsx:34 (GoalDialog com CreateGoalInput de src/hooks/useSalesGoals.ts) | só relatório |
| `src/types/gravacao-database.ts` | B | TecnicaGravacao, TecnicaGravacaoVariante, FornecedorGravacao, TecnicaFaixaArea | `src/hooks/gravacao/useFornecedoresGravacao.ts` `src/hooks/gravacao/useTecnicasGravacao.ts` `src/hooks/gravacao/useVariantesGravacao.ts` `src/types/index.ts` | src/types/gravacao.ts:17 (interface TecnicaGravacao), reexportada em src/hooks/tecnicas/index.ts:58-66 | só relatório |
| `src/types/mockup.ts` | B | MockupDraft, PersonalizationArea, LogoData, GeneratedMockup | `src/types/index.ts` | src/hooks/useMockupDraft.ts:10 (MockupDraftData) e src/components/mockup/MultiAreaManager.tsx:16 (PersonalizationArea) | só relatório |
| `src/types/product.ts` | B | Product, ProductColor, ProductVariation, KitItem | `src/types/index.ts` | src/types/product-catalog.ts:30 (interface Product) | só relatório |
| `src/types/quote.ts` | B | QuoteStatus, ClientResponse, Quote, QuoteItem | `src/types/index.ts` | src/hooks/quotes/quoteTypes.ts:22 (QuoteItem) | só relatório |
| `src/utils/resilience.ts` | B | CircuitBreaker, bitrixCircuitBreaker, erpCircuitBreaker, aiCircuitBreaker | — | src/lib/circuit-breaker.ts:89 (getCircuitBreaker, usado em src/lib/edge-function-client.ts:2, src/lib/crm-db.ts:12 e src/lib/external-db/invoke.ts:11) e src/lib/security/circuit-breaker.ts:20 (usado em src/lib/external-rpc.ts:12). | só relatório |
| `src/components/common/GlassElements.tsx` | C | GlassCard, GlassPanel, GlassOverlay, GlassButton | — | src/components/layout/MainLayout.tsx:252 (classes bg-background/70 backdrop-blur-lg) + utilitários .glass em src/index.css:1281 | só relatório |
| `src/components/common/StatusTimeline.tsx` | C | StatusTimeline, HorizontalStatusBar, CurrentStatus | — | src/components/quotes/QuoteStatusTimeline.tsx:124; src/components/orders/OrderHistoryTimeline.tsx (em src/pages/sicoob/orders/OrderDetailPage.tsx:28) | só relatório |
| `src/components/effects/SkeletonTransition.tsx` | C | SkeletonTransition | — | padrão vivo de transição: src/components/effects/PageTransition.tsx (lazy em src/components/layout/MainLayout.tsx:27) | só relatório |
| `src/components/layout/LayoutComponents.tsx` | C | Container, Section, Grid, Stack | `src/components/layout/index.ts` | Divider equivale a src/components/ui/separator.tsx (vivo); demais são utilitários Tailwind inline | só relatório |
| `src/components/layout/PageHeader.tsx` | C | PageHeader, PageHeaderCompact | — | src/components/layout/MainLayout.tsx:271 (PersistentBreadcrumbs global); os títulos são feitos inline em cada página | só relatório |
| `src/components/loading/index.ts` | C |  | — | src/components/ui/skeleton.tsx:23 (184 importações) | só relatório |
| `src/components/loading/LoadingOverlay.tsx` | C | LoadingOverlay, Spinner, LoadingDots, ProgressLoader | `src/components/loading/index.ts` | padrão Loader2 (lucide-react, 669 usos); src/components/ui/progress.tsx | só relatório |
| `src/components/search/GlobalSearch.tsx` | C | GlobalSearch, useGlobalSearch | — | src/components/search/GlobalSearchPalette.tsx:47 (montado em src/components/layout/Header.tsx:44) | só relatório |
| `src/components/search/SmartSuggestions.tsx` | C | SmartSuggestions, InlineSuggestions, SmartFilters | — | A busca viva é src/components/layout/Header.tsx:44,145 (GlobalSearchPalette, com estado inicial em src/components/search/GlobalSearchIdleState.tsx). | só relatório |
| `src/components/ui/LoadingOverlay.tsx` | C | LoadingOverlay, InlineLoader, SkeletonPulse, default | `src/components/ui/index.ts` | nenhuma viva (duplicata em src/components/loading/LoadingOverlay.tsx também órfã); padrão vivo: Loader2 inline | só relatório |
| `src/components/ui/UrgencyBadge.tsx` | C | UrgencyBadge, LimitedStockBadge, TrendingBadge, FlashSaleBadge | `src/components/ui/index.ts` | nenhuma | só relatório |
| `src/hooks/gravacao/useFornecedoresGravacao.ts` | C | useFornecedoresGravacao | `src/hooks/gravacao/index.ts` | nenhuma (preços por fornecedor são lidos como alias customization_price_tables → tabela_preco_fornecedores_gravacao, src/lib/external-db/tables.ts:95) | só relatório |
| `src/lib/personalization/services/index.ts` | C |  | `src/lib/personalization/index.ts` | NÃO SE APLICA: só reexporta o serviço morto | só relatório |
| `src/lib/personalization/services/pricing.service.ts` | C | PricingRequest, PricingResponse, BatchPricingRequest, BatchPricingResponse | `src/lib/personalization/index.ts` `src/lib/personalization/services/index.ts` | src/hooks/useCustomizationPrice.ts:41 (calculatePrice via RPC, com validateRpcPayload/PRICE_CONTRACT) e src/hooks/tecnicas/usePrecoCalculation.ts:153,214 | só relatório |
| `src/components/admin/products/kit-components/index.ts` | D |  | — | src/components/admin/products/ProductFormStepContent.tsx:31 (import direto) | só relatório |
| `src/components/audit/index.ts` | D |  | — | N/A (barrel) | só relatório |
| `src/components/BridgeStatusBanner.tsx` | D |  | — | src/components/system/BridgeStatusBanner.tsx:31 (renderizado em src/components/layout/AuthenticatedShell.tsx:36) | só relatório |
| `src/components/effects/index.ts` | D |  | — | src/components/layout/MainLayout.tsx:27 (importa PageTransition direto) | só relatório |
| `src/components/filters/index.ts` | D |  | — | imports diretos, ex.: src/pages/FiltersPage.tsx:11 importa @/components/filters/PresetsBar | só relatório |
| `src/components/layout/index.ts` | D |  | — | imports diretos: src/components/layout/MainLayout.tsx, ProtectedRoute.tsx, SicoobRoute.tsx etc. (sem barrel) | só relatório |
| `src/components/mobile/index.ts` | D |  | — | src/components/layout/MainLayout.tsx:42-43 (import direto de SmartMobileNav) | só relatório |
| `src/components/onboarding/index.ts` | D |  | — | imports diretos em src/components/layout/MainLayout.tsx:37 e src/pages/HelpCenterPage.tsx:12 | só relatório |
| `src/components/personalization/index.ts` | D |  | — | N/A (barrel) | só relatório |
| `src/components/pricing/index.ts` | D |  | — | src/pages/PriceSimulatorPage.tsx:3-4 (import direto dos componentes) | só relatório |
| `src/components/product-registration/index.ts` | D |  | — | src/pages/ProductRegistrationPage.tsx:9 (import direto dos componentes) | só relatório |
| `src/components/products/customization/index.ts` | D |  | — | src/components/products/ProductCustomizationOptions.tsx:16 (import direto, sem barrel) | só relatório |
| `src/components/products/index.ts` | D |  | — | Não se aplica: os componentes vivos são importados por caminho direto, como src/components/products/ProductGrid.tsx:1. | só relatório |
| `src/components/ramo-atividade/index.ts` | D |  | — | src/components/filters/filter-panel/sections/RamosFilter.tsx:5-6 (import direto de RamoAtividadeBadge e RamoAtividadeGroupAccordion) | só relatório |
| `src/components/ui/index.ts` | D |  | — | n/a (imports diretos por arquivo, ex. src/pages/QuotesDashboardPage.tsx:9) | só relatório |
| `src/hooks/simulator/index.ts` | D |  | — | src/components/simulator/wizard/StepSpecs.tsx:9 e StepProduct.tsx:27 (imports diretos dos hooks) | só relatório |
| `src/hooks/useAccessSecurity.ts` | D |  | — | src/hooks/admin/useAccessSecurity.ts:46 | só relatório |
| `src/hooks/useColors.ts` | D |  | — | src/hooks/useColorSystem.ts:140 | só relatório |
| `src/hooks/useQuotes.ts` | D |  | — | src/hooks/quotes/useQuotes.ts (reexportado em src/hooks/index.ts:15) | só relatório |
| `src/lib/personalization/repositories/index.ts` | D |  | `src/lib/personalization/index.ts` | src/lib/personalization/repositories/priceTable.repository.ts (importado direto em pricing.service.ts:8) | só relatório |
| `src/types/browser.d.ts` | D |  | — | n/a (consumido pelo tsc via tsconfig.app.json:38-40) | só relatório |
| `src/types/index.ts` | D |  | — | imports diretos, ex. src/constants/orders.ts:1 (@/types/orders) | só relatório |
| `src/types/speech-recognition.d.ts` | D |  | — | n/a (tipos ambientes consumidos pelo typecheck) | só relatório |
| `src/vite-env.d.ts` | D |  | — | o próprio arquivo (incluído pelo tsconfig) | só relatório |

## 7. Desfecho — o que foi ligado, reclassificado e bloqueado

Re-scan depois dos merges (`aa1a181`, com as PRs #1106 e #1107 já na `main`):

```bash
$ node scripts/auditoria-orfaos/scan.cjs . .orfaos/scan.json
{"arquivos_src":2117,"testes_e_stories":1158,"alcancaveis_producao":1931,"orfaos":136,"orfaos_com_export":133}
```

Antes: `alcancaveis_producao=1929`, `orfaos=139`. Os 3 arquivos ligados saíram da lista
(`jq '.orfaos[].arquivo' | grep -i categor` não devolve mais `CategorySidebarPanel.tsx`,
`index.ts` nem `useCategoriesTree.ts`).

### LIGADO

| Arquivo | Onde | Prova |
| --- | --- | --- |
| `src/hooks/useCategoriesTree.ts` | `src/components/categories/CategorySidebarPanel.tsx:123` | PR #1107 (merge `e0ee82a`) |
| `src/components/categories/index.ts` | `src/pages/Index.tsx:9` | idem |
| `src/components/categories/CategorySidebarPanel.tsx` | `src/pages/Index.tsx:155` | idem |

Deploy de produção: deployment GitHub `8620638122`, ref `e0ee82a7`, estado `success` em
`2026-12-17T03:08:15Z`.

### RECLASSIFICADO para B na reanálise

- `src/components/categories/CategoryTreeNavigation.tsx` e `CategoryTreeNavigator.tsx` —
  superadas por `CategorySidebarPanel`, que é superconjunto (busca, breadcrumb, rail colapsado).
- `src/pages/GestorApprovalsPage.tsx` — substituída por `src/pages/sicoob/GestorApprovalsPage.tsx`
  (`/gestor/aprovacoes`, `src/routes/config/sicoob-rbac.ts:22`), que já cobre a aba "Canais" com
  `ManagerNotificationChannelsCard`. A aba "Auditoria" da órfã lê `public.order_approval_history`,
  que tem **0 linhas** no projeto oficial e não é escrita pelo fluxo vivo (que usa
  `public.sicoob_approval_requests`, 4 linhas, última de 2026-10-16) — portá-la entregaria tela
  sempre vazia.

### BLOQUEADO (regra do `AGENTS.md`)

- **A1 — importação em massa de produtos (6 arquivos):** grava no catálogo externo
  `doufsxqlfjyuvxuezpln`, que o `AGENTS.md` declara somente leitura e o código impõe com
  `403 CATALOG_READ_ONLY` (`supabase/functions/_shared/external-read-only.ts:5-10`).
- **A4 — `src/lib/personalization/validators.ts` e A5 — `selectors.ts`:** ligar muda preço/custo
  cobrado do cliente (`validators.ts:289,300-313`; `selectors.ts:236-265,270`). `AGENTS.md`
  manda chamar o dono em trade-off de negócio.

### Categorias depois da reanálise

| Categoria | Antes (17/12) | Depois |
| --- | --- | --- |
| A | 14 | 11 (3 ligados, 8 bloqueados) |
| B | 87 | 90 |
| C | 14 | 14 |
| D | 24 | 24 |

