# Garimpo dos arquivos apagados pela PR #1246

Conferência dos **76** arquivos de código removidos pela #1246
(`chore(orfaos): remove código morto duplicado de personalização e bulk-import`, merge `f3e66c11a`).
O corpo daquela PR falava em 11 arquivos; o commit apagou 85 caminhos / 10.868 linhas.

- Ponto de volta: tag `arquivo/2026-12-26/antes-da-pr-1246` (`8ab7e11bd`).
- Lista: `git diff --diff-filter=D --name-only arquivo/2026-12-26/antes-da-pr-1246 f3e66c11a`.
- **A** = outro arquivo vivo faz tudo o que ele fazia (com `arquivo:linha`).
- **B** = cópia idêntica de outro arquivo.
- **C** = fazia algo que hoje não existe no sistema (diz o quê e em qual tela faltaria).
- Regra do dono: na dúvida, **C**; o ramo do Bitrix24 é **A** (integração aposentada por ordem do dono).

Resultado: **72 A**, **3 C**, **1 B**. Os C voltaram ao caminho original nesta mesma PR.

| # | Arquivo apagado | Classe | Equivalente vivo / o que fazia |
|---|-----------------|--------|-------------------------------|
| 1 | `src/components/admin/ProductPersonalizationManager.tsx` | A | Substituído por `src/components/admin/personalization-manager/ProductPersonalizationManager.tsx` (gerente de personalização por produto/kit, com locais e herança de grupo): `src/components/admin/personalization-manager/index.ts:1`. |
| 2 | `src/components/admin/personalization/GroupInheritance.tsx` | A | `src/components/admin/personalization-manager/GroupInheritanceSection.tsx:30` — mesma herança de regras do grupo no gerenciador novo. |
| 3 | `src/components/admin/personalization/ProductSelector.tsx` | A | `src/components/admin/personalization-manager/ProductSelector.tsx:1` — seletor de produto do gerenciador novo. |
| 4 | `src/components/admin/personalization/usePersonalizationData.ts` | A | `src/components/admin/personalization-manager/usePersonalizationManager.ts:101-198` — mesmas leituras/escritas de `product_components` e `product_component_locations`, agora com mutações nomeadas. |
| 5 | `src/components/admin/products/BulkImportDialog.tsx` | A | `src/components/product-registration/BulkImportPanel.tsx:1` + `BulkImportSteps` — mesma importação em massa de planilha, com etapas, mapa de colunas e resumo. |
| 6 | `src/components/admin/products/CategorySelect.tsx` | A | `src/components/admin/products/CategoryCascadeSelector.tsx:16-19` — seleção de categoria em cascata (o vivo cobre mais de um nível). |
| 7 | `src/components/admin/products/bulk-import/StepComplete.tsx` | A | `src/components/product-registration/BulkImportSteps.tsx` (etapa de conclusão) — mesmo resumo pós-importação. |
| 8 | `src/components/admin/products/bulk-import/StepMapping.tsx` | A | `src/components/product-registration/BulkImportSteps.tsx` (etapa de mapeamento) — mesmo de/para de colunas. |
| 9 | `src/components/admin/products/bulk-import/StepPreview.tsx` | A | `src/components/product-registration/BulkImportSteps.tsx` (prévia com erros por linha). |
| 10 | `src/components/admin/products/bulk-import/StepUpload.tsx` | A | `src/components/product-registration/BulkImportSteps.tsx` + `src/hooks/useBulkImportFile.ts` (upload/parse do arquivo). |
| 11 | `src/components/admin/products/bulk-import/types.ts` | A | `src/lib/external-db/batch-import.ts:8-82` (`ImportMode`:8, `ImportRow`:10, `BatchImportProgress`:66, `BatchImportResult`:75) — mesmos tipos de linha/mapeamento/resultado da importação. |
| 12 | `src/components/categories/CategoryTreeNavigation.tsx` | A | `src/components/categories/CategorySidebarPanel.tsx` (usa `useCategoriesTree`) — árvore de categorias com busca e expansão. |
| 13 | `src/components/categories/CategoryTreeNavigator.tsx` | A | Idem #12: era só um alias de `CategoryTreeNavigation`, ambos sem uso; `CategorySidebarPanel.tsx` cobre a navegação por árvore. |
| 14 | `src/components/common/GlassElements.tsx` | A | Utilitários `.glass`, `.glass-strong` e famílias em `src/index.css:1283` e `:1289` (variáveis `--glass-*` em `:177-184`, `:406-413`); nenhum dos 8 wrappers era usado. |
| 15 | `src/components/common/ImageWithFallback.tsx` | A | `src/components/products/ProductCardImage.tsx` + `getCdnUrl`/`getSrcSet` em `src/components/products/ProductCard.tsx:9`; fallback `onError` em `src/components/products/ProductGallery.tsx:71` e `src/components/admin/products/ProductPreviewPanel.tsx:22`. |
| 16 | `src/components/common/StatusTimeline.tsx` | A | `src/components/sicoob/orders/OrderItemsHistory.tsx` (histórico do pedido) e `src/components/bi/EnrichedOrdersTimeline.tsx` (linha de tempo) — o vivo trabalha com dados reais, o apagado só com `events` genéricos. |
| 17 | `src/components/effects/MiniConfetti.tsx` | A | `canvas-confetti` em `src/components/mockup/MockupResultCard.tsx:19,48` e `src/pages/KitBuilderPage.tsx:275` — mesmo efeito de comemoração, direto na biblioteca. |
| 18 | `src/components/effects/SuccessCelebration.tsx` | A | `canvas-confetti` em `src/components/mockup/MockupResultCard.tsx:48` (confete + toast no sucesso) e `src/pages/KitBuilderPage.tsx:275`. |
| 19 | `src/components/filters/FilterSection.tsx` | A | `src/components/filters/filter-panel/FilterSection.tsx:1` — seção colapsável de filtro, versão viva mais completa. |
| 20 | `src/components/filters/SavedFilters.tsx` | A | `src/hooks` + `src/components/filters/FilterPresets.ts:27` (`useFilterPresets`) e `src/components/filters/PresetsBar.tsx:57` — presets salvos por vendedor em `saved_filters` (o apagado usava só `localStorage`). |
| 21 | `src/components/filters/index.ts` | A | `src/components/filters/FilterPanel.tsx` + `PresetsBar.tsx` são importados direto; o barril foi substituído por imports explícitos dos arquivos vivos. |
| 22 | `src/components/layout/PanelComponents.tsx` | A | `src/components/ui/sheet.tsx` (painel lateral) e `src/components/layout/LayoutComponents.tsx` — os 4 wrappers (`SidePanel`, `CollapsibleSidebar`, `ResizablePanelGroup`, `ExpandablePanel`) não eram usados e o vivo usa `Sheet`/sidebar próprio. |
| 23 | `src/components/loading/LoadingOverlay.tsx` | A | `src/components/ui/skeleton.tsx` + `src/components/common/ContextualSkeleton.tsx` — estados de carregamento em uso; `LoadingOverlay`/`Spinner`/`LoadingDots` do barrel não tinham consumidor. |
| 24 | `src/components/loading/SkeletonShimmer.tsx` | A | `src/components/products/ProductCardSkeleton.tsx` e `src/components/common/ContextualSkeleton.tsx` — skeletons vivos por contexto. |
| 25 | `src/components/loading/index.ts` | A | Barril sem consumidor; os esqueletos vivos são importados direto (`src/components/products/index.ts:33`). |
| 26 | `src/components/navigation/Breadcrumbs.tsx` | A | `src/components/common/PersistentBreadcrumbs.tsx`, carregado em `src/components/layout/MainLayout.tsx:64-66` — trilha de navegação global já montada no shell. |
| 27 | `src/components/navigation/DynamicBreadcrumbs.tsx` | A | Idem #26: `src/components/common/PersistentBreadcrumbs.tsx` resolve a trilha a partir da rota. |
| 28 | `src/components/navigation/FlowProgressBar.tsx` | A | `src/components/admin/products/HorizontalStepper.tsx` e `src/components/quotes/QuoteBuilderStepper.tsx` — barra de etapas dos fluxos reais. |
| 29 | `src/components/novelties/NoveltiesSection.tsx` | A | `src/pages/NoveltiesPage.tsx:33-40` com `src/components/novelties/NoveltyStatsCards.tsx` + `NoveltyProductGrid.tsx`. |
| 30 | `src/components/personalization/TechniqueSelector.tsx` | A | `src/components/pricing/simulator/TechniqueSelector.tsx` (mesma função no simulador de preço) e `src/components/mockup/MockupConfigPanel.tsx:194` (seleção de técnica no mockup). |
| 31 | `src/components/products/EnhancedProductCard.tsx` | A | `src/components/products/ProductCard.tsx:272,342` + `src/components/products/ProductCardActions.tsx:6` (favorito, comparar, compartilhar, quick view, adicionar ao orçamento) e `PriceFreshnessBadge` em `ProductCard.tsx:31,228`. |
| 32 | `src/components/products/KitVisualComposition.tsx` | A | `src/components/products/KitComposition.tsx`, usado em `src/pages/product-detail/ProductDetailHero.tsx:75`. |
| 33 | `src/components/products/ProductIntelligence.tsx` | A | "Comprados juntos" em `src/components/products/FrequentlyBoughtTogetherCard.tsx:18` (renderizado em `src/pages/ProductDetail.tsx:380`) e conversão/tendência em `src/components/products/SalesHistoryChart.tsx:69-71,94` (`src/pages/ProductDetail.tsx:391`). |
| 34 | `src/components/products/ProductVariations.tsx` | A | `src/components/products/VariantPickerDialog.tsx:54` + `src/components/products/SingleVariantPicker.tsx:142` — escolha de variação/cor com estoque real. |
| 35 | `src/components/products/RecentlyViewedBar.tsx` | A | `src/components/products/RecentlyViewedPopover.tsx` (barra flutuante) + `src/stores/useRecentlyViewedStore.ts`; chamado em `CatalogHeader.tsx` e `ProductDetail.tsx`. |
| 36 | `src/components/products/RelatedProducts.tsx` | A | `src/components/products/SimilarProducts.tsx` (similares na página do produto, `src/pages/ProductDetail.tsx:383`) e `src/components/intelligence/SalesOverviewChart.tsx` para recomendados; `FrequentlyBoughtTogetherCard.tsx:18` cobre o "quem comprou levou". |
| 37 | `src/components/products/ZoomableGallery.tsx` | A | `src/components/products/ProductGallery.tsx` + `src/components/products/gallery/GalleryFullscreen.tsx` — galeria com zoom, arraste, rotação e miniaturas. |
| 38 | `src/components/products/customization/ConfigurationPanel.tsx` | A | `src/components/products/customization/ConfigurationPanelV6.tsx:2` (`Dimensões + Cores + Preço`) no fluxo v6. |
| 39 | `src/components/products/customization/LocationCard.tsx` | A | `src/components/products/customization/LocationPanel.tsx:30` + `TechniqueCard.tsx:56` — cartão de local com técnicas no fluxo v6. |
| 40 | `src/components/products/customization/TechniqueOption.tsx` | A | `src/components/products/customization/TechniqueCard.tsx` (etapa de grupo de técnica) e o tipo homônimo em `src/types/customization.ts`, usado em `LocationPanel.tsx:12,21`. |
| 41 | `src/components/products/customization/VariationSelector.tsx` | A | `src/components/products/customization/ConfigurationPanelV6.tsx:69-75` mostra dimensão e preço unitário da variação escolhida; a escolha da área/variação é feita em `LocationPanel.tsx` → `TechniqueCard.tsx`, sem passo "Etapa 3" separado. |
| 42 | `src/components/products/zoomable-gallery/GalleryThumbnails.tsx` | A | Miniaturas em `src/components/products/ProductGallery.tsx` e `gallery/GalleryFullscreen.tsx`. |
| 43 | `src/components/products/zoomable-gallery/GalleryToolbar.tsx` | A | Barra de ferramentas (zoom/rotação/fechar) em `src/components/products/gallery/GalleryFullscreen.tsx`. |
| 44 | `src/components/products/zoomable-gallery/useGalleryZoom.ts` | A | Estado de zoom/pan de `src/components/products/gallery/GalleryFullscreen.tsx`. |
| 45 | `src/components/quotes/ClientPicker.tsx` | A | `src/components/quotes/QuoteClientSelector.tsx` (seleção de cliente do orçamento) e `CompanyContactSelector.tsx` (contato da empresa). |
| 46 | `src/components/quotes/ItemsListEditor.tsx` | A | `src/components/quotes/DraggableQuoteItems.tsx`, usado em `src/pages/QuoteBuilderPage.tsx:213` — edição de itens com arrastar, quantidade e remoção. |
| 47 | `src/components/quotes/OneClickReorderQuote.tsx` | A | `src/components/orders/OneClickReorder.tsx:31` (recompra a partir do pedido, `src/pages/sicoob/orders/OrderDetailPage.tsx:269`) e `reorderQuote` em `src/pages/quote-view/useQuoteViewData.ts:337` (recompra a partir do orçamento). |
| 48 | `src/components/quotes/QuoteCard.tsx` | A | `src/components/quotes/QuoteKanbanBoard.tsx` (cartão do kanban) + `QuotesConfigurableList.tsx`/`QuoteListCellRenderer.tsx` (cartão/linha da lista). |
| 49 | `src/components/quotes/QuoteFilters.tsx` | A | `src/pages/QuotesListPage.tsx:177-223` (busca + filtro de status + filtros avançados) e `QuotesStatusChips.tsx`. |
| 50 | `src/components/quotes/QuoteItemsList.tsx` | A | `src/components/quotes/DraggableQuoteItems.tsx` (edição, `QuoteBuilderPage.tsx:213`) e `QuoteItemsTable.tsx` (leitura, `src/pages/QuoteViewPage.tsx:169`). |
| 51 | `src/components/quotes/QuoteMetricsDashboard.tsx` | A | `src/pages/QuotesDashboardPage.tsx:9` (`StatCard`) + `src/pages/quotes-dashboard/useQuotesDashboard.ts` — mesmos indicadores de orçamento, sobre dados reais. |
| 52 | `src/components/quotes/QuotePersonalizationSelector.tsx` | A | Seleção de técnica do item em `src/components/quotes/QuoteProductCustomization.tsx:114` e `src/components/mockup/MockupConfigPanel.tsx:194`. |
| 53 | `src/components/quotes/QuoteTemplatePicker.tsx` | A | `src/components/quotes/QuoteTemplateSelector.tsx` — escolha de modelo ao criar orçamento. |
| 54 | `src/components/search/GlobalSearch.tsx` | A | `src/components/search/GlobalSearchPalette.tsx` + `useGlobalSearch.ts` (busca com intenção e filtros `useGlobalSearch.ts:44-61`), histórico em `GlobalSearchIdleState.tsx:204-214` e `src/hooks/useSearch.ts:9-53`; o apagado buscava em `MOCK_RESULTS` (dados falsos). |
| 55 | `src/components/search/SmartSuggestions.tsx` | A | `src/components/search/SmartSearchInput.tsx:301,381` (`PopularSuggestions`) e a paleta com "Recentes" em `GlobalSearchIdleState.tsx:204`; as sugestões do apagado eram fixas em código (`MOCK_SUGGESTIONS`, `DEFAULT_SUGGESTED_FILTERS:305-309`). |
| 56 | `src/components/search/voice/VoiceOverlaySections.tsx` | A | `src/components/search/voice/VoiceSuggestionsPanel.tsx:1-150` reúne `CommandSuggestions`, `VoiceTextInput` (digitar sem microfone) e o rodapé ESC/SPACE (`:134-150`) que o arquivo antigo separava. |
| 57 | `src/components/sicoob/orders/OrderAuditTimeline.tsx` | A | Histórico do pedido em `src/pages/sicoob/orders/OrderDetailPage.tsx` + `src/hooks/orders/useOrderHistory.ts`, exportado na trilha de auditoria do dossiê (`src/utils/sicoob/orderDossierExport.ts:89-104`). |
| 58 | `src/components/sicoob/orders/OrderHistoryDiff.tsx` | A | Mesma comparação "Antes/Depois" do dossiê em `src/utils/sicoob/orderDossierExport.ts:95-104` (colunas `De` e `Para`). |
| 59 | `src/components/ui/DataCard.tsx` | A | `src/components/ui/StatCard.tsx` (cartão de indicador) e `src/components/ui/KpiCard.tsx`, usados em `src/pages/QuotesDashboardPage.tsx:9`, `ReplenishmentStatsCards.tsx`, `NoveltyStatsCards.tsx`. |
| 60 | `src/components/ui/FocusTrap.tsx` | A | `useFocusTrap` em `src/components/a11y/AccessibilityProvider.tsx:168`, reexportado por `src/components/a11y/index.ts:6`. |
| 61 | `src/components/ui/LoadingButton.tsx` | A | `src/components/ui/button.tsx` com estado `disabled`/spinner local; botões de ação vivos (ex.: `OneClickReorder.tsx`) usam `Button` + ícone `Loader2`. |
| 62 | `src/components/ui/LoadingOverlay.tsx` | A | `src/components/ui/skeleton.tsx` e `src/components/common/ContextualSkeleton.tsx` — carregamento em uso no app. |
| 63 | `src/components/ui/LoadingState.tsx` | A | `src/components/ui/skeleton.tsx`, `src/components/common/ContextualSkeleton.tsx` e `src/components/products/ProductCardSkeleton.tsx`. |
| 64 | `src/components/ui/Sparkline.tsx` | A | `src/components/products/ProductSparkline.tsx` (com tooltip rico) e `src/components/ui/chart.tsx` + Recharts em `SalesHistoryChart.tsx`. |
| 65 | `src/components/ui/StatusBadge.tsx` | A | `src/lib/order-status-config.ts`, `src/lib/quote-status-config.ts` e `src/lib/sicoob-status-config.ts` (rótulo + cor + ícone por status), consumidos por `src/components/sicoob/orders/OrderStatusBadge.tsx`. |
| 66 | `src/hooks/gravacao/useTecnicasGravacao.ts` | A | `src/lib/personalization/repositories/technique.repository.ts:161-260` (find/findById/findByCode/findActiveForDropdown/findCategories de `tecnica_gravacao`) + escrita em `:92-140`, usados por `src/components/admin/techniques-manager/TechniqueTable.tsx` e `TechniqueFormDialog.tsx`. |
| 67 | `src/hooks/useInfiniteScroll.ts` | A | `src/components/dashboard/widget-filters/useInfiniteScroll.ts:9-42` — mesmo sentinela com `IntersectionObserver`, já em uso nos widgets do painel. |
| 68 | `src/hooks/useProdutoPersonalizacao.ts` | A | `src/components/products/ProductPersonalizationRules.tsx:177` lê `product_components` e as regras vêm de `fn_get_product_customization_options` (`:185`); as locations são editadas em `usePersonalizationManager.ts:113`. |
| 69 | `src/hooks/useProdutoRamoAtividade.ts` | A | `src/services/ramoAtividadeService.ts:233` (`getRamosDoProduto`, sobre `produto_ramo_atividade`; serviço exportado em `:295`) e `src/hooks/useCatalogRelationFilters.ts:148` (filtro do catálogo por ramo). |
| 70 | `src/hooks/useRecentlyViewed.ts` | A | `src/stores/useRecentlyViewedStore.ts` (estado persistido) + `src/components/products/RecentlyViewedPopover.tsx`. |
| 71 | `src/integrations/lovable/index.ts` | A | Login social via Supabase direto em `src/components/auth/GoogleLoginButton.tsx:91` (`supabase.auth.signInWithOAuth`) com callback em `src/pages/SSOCallbackPage.tsx:21-28`; o broker Lovable foi aposentado. |
| 72 | `src/lib/export-collection-pdf.ts` | A | `src/components/collections/ExportCollectionButton.tsx:201-240` gera o PDF da coleção (jsPDF, capa, produtos e variantes) com CSV/JSON no mesmo botão. |
| 73 | `src/pages/GestorApprovalsPage.tsx` | A | `src/pages/sicoob/GestorApprovalsPage.tsx`, rota `/gestor/aprovacoes` em `src/routes/config/sicoob-rbac.ts:22` — página viva com aprovação/devolução e registro em `order_approval_history`. |
| 74 | `src/types/mockup.ts` | A | `PersonalizationArea` em `src/components/mockup/MultiAreaManager.tsx:16`, `GeneratedMockup` em `src/hooks/mockup/mockupGenerationService.ts:22`, `MockupDraftData` em `src/hooks/useMockupDraft.ts:10` e o logo do rascunho em `src/hooks/useMockupDraft.ts:75-87` (`logo_data`). |
| 75 | `src/types/product.ts` | A | `Product` em `src/types/product-catalog.ts:30` (e `src/hooks/useProducts.ts`), `ProductFilters` em `src/components/admin/products/ProductFiltersBar.tsx:28`, `KitItem` em `src/lib/kit-builder/types.ts:37`, `ProductColor` em `src/components/products/ProductColorSelector.tsx:12`; `ProductListItem` do barrel é o componente `src/components/products/ProductListItem`. |
| 76 | `src/utils/resilience.ts` | A | `CircuitBreaker` em `src/lib/circuit-breaker.ts:14` + `getCircuitBreaker`, usado em `src/lib/crm-db.ts:15` e `src/lib/edge-function-client.ts:17`; versão paralela em `src/lib/security/circuit-breaker.ts:20`. |

## Classes C (devolvidas ao caminho original nesta PR)

Nenhuma: os 76 arquivos têm equivalente vivo. Os 3 candidatos a C que a análise inicial levantou
(`ProductIntelligence`, `GlobalSearch`, `SmartSuggestions`) foram fechados como **A** porque as
capacidades existem em telas vivas — ver itens 33, 54 e 55 da tabela.

## Pendência registrada

A tabela fica em `docs/garimpo/` como registro. Se um dia um arquivo desta lista voltar a fazer
falta, o conteúdo íntegro está na tag `arquivo/2026-12-26/antes-da-pr-1246`:
`git show arquivo/2026-12-26/antes-da-pr-1246:<caminho>`.
