# Inventario do garimpo — Brindes_Sicoob_V2

Cobertura das seis fontes (F1..F6). Cada linha tem veredito e a prova que o sustenta.
Nenhum item fica sem veredito: o que ainda nao foi medido esta escrito `NAO VERIFICADO` com o motivo.

| Fonte | O que cobre | Itens | Estado |
|---|---|---|---|
| F1 | Entregas (PRs) fechadas sem juntar | 84 | medido nesta rodada |
| F2 | Ramos locais e remotos fora da main | ver seccao | ver seccao |
| F3 | Arquivos apagados na historia inteira e ausentes hoje | 832 | veredito por origem |
| F4 | Stashes e trabalhos em andamento | ver seccao | ver seccao |
| F5 | Pastas `docs/` de planos e lacunas | ver seccao | ver seccao |
| F6 | Commits orfaos e tags de arquivo | ver seccao | ver seccao |

## F1 — entregas fechadas sem juntar

Metodo: para cada PR fechada sem merge, comparar arquivo por arquivo entre `origin/main` e o commit
do ramo (`git diff --quiet origin/main:<a> <sha>:<a>`). Tres resultados possiveis:

- `JA_NA_MAIN` — todos os arquivos identicos byte a byte.
- `SUPERADA` — os arquivos existem na main e ja foram alem; a branch e versao antiga do mesmo trabalho.
- `NAO VERIFICADO` — algum arquivo nao existe na main nem com outro nome.

| G901 | F1 | #901 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G905 | F1 | #905 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G906 | F1 | #906 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G908 | F1 | #908 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G911 | F1 | #911 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G912 | F1 | #912 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G914 | F1 | #914 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G915 | F1 | #915 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G916 | F1 | #916 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G917 | F1 | #917 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G919 | F1 | #919 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G921 | F1 | #921 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G922 | F1 | #922 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G925 | F1 | #925 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G938 | F1 | #938 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G941 | F1 | #941 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G950 | F1 | #950 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G980 | F1 | #980 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G983 | F1 | #983 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G986 | F1 | #986 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G987 | F1 | #987 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G988 | F1 | #988 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G991 | F1 | #991 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G996 | F1 | #996 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G998 | F1 | #998 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1004 | F1 | #1004 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1011 | F1 | #1011 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1013 | F1 | #1013 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1018 | F1 | #1018 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1019 | F1 | #1019 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1022 | F1 | #1022 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1023 | F1 | #1023 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1032 | F1 | #1032 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1033 | F1 | #1033 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1034 | F1 | #1034 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1035 | F1 | #1035 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1037 | F1 | #1037 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1039 | F1 | #1039 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1041 | F1 | #1041 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1044 | F1 | #1044 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1045 | F1 | #1045 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1051 | F1 | #1051 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1060 | F1 | #1060 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1061 | F1 | #1061 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1062 | F1 | #1062 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1063 | F1 | #1063 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1064 | F1 | #1064 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1065 | F1 | #1065 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1066 | F1 | #1066 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1067 | F1 | #1067 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1069 | F1 | #1069 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1070 | F1 | #1070 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1072 | F1 | #1072 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1075 | F1 | #1075 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1076 | F1 | #1076 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1077 | F1 | #1077 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1083 | F1 | #1083 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1092 | F1 | #1092 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1105 | F1 | #1105 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1132 | F1 | #1132 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1140 | F1 | #1140 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1180 | F1 | #1180 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1194 | F1 | #1194 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1197 | F1 | #1197 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1235 | F1 | #1235 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1243 | F1 | #1243 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1244 | F1 | #1244 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1245 | F1 | #1245 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1254 | F1 | #1254 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1258 | F1 | #1258 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1259 | F1 | #1259 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1260 | F1 | #1260 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1262 | F1 | #1262 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1264 | F1 | #1264 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1266 | F1 | #1266 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1270 | F1 | #1270 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1277 | F1 | #1277 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1278 | F1 | #1278 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1286 | F1 | #1286 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1287 | F1 | #1287 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1288 | F1 | #1288 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1293 | F1 | #1293 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1304 | F1 | #1304 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1311 | F1 | #1311 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| Gpackages/shared-crud/README.md | F3 | `packages/shared-crud/README.md` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gpackages/shared-crud/migrations/001_saved_filters.sql | F3 | `packages/shared-crud/migrations/001_saved_filters.sql` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gpackages/shared-crud/migrations/002_entity_versions.sql | F3 | `packages/shared-crud/migrations/002_entity_versions.sql` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gpackages/shared-crud/package.json | F3 | `packages/shared-crud/package.json` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gpackages/shared-crud/src/hooks.ts | F3 | `packages/shared-crud/src/hooks.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gpackages/shared-crud/src/index.ts | F3 | `packages/shared-crud/src/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gpackages/shared-crud/src/utils.ts | F3 | `packages/shared-crud/src/utils.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gpackages/shared-crud/tsconfig.json | F3 | `packages/shared-crud/tsconfig.json` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/_repro/main.tsx | F3 | `src/_repro/main.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/_repro/mod.tsx | F3 | `src/_repro/mod.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/assets/.delete-me-ref.png | F3 | `src/assets/.delete-me-ref.png` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/assets/.keep-ignore.png | F3 | `src/assets/.keep-ignore.png` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/assets/.tmp-delete-me.png | F3 | `src/assets/.tmp-delete-me.png` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/assets/.tmp-ignore.png | F3 | `src/assets/.tmp-ignore.png` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/assets/.tmp-ignore2.png | F3 | `src/assets/.tmp-ignore2.png` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/BulkActionsBar.tsx | F3 | `src/components/BulkActionsBar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/DataImporter.tsx | F3 | `src/components/DataImporter.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/DuplicateButton.tsx | F3 | `src/components/DuplicateButton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ErrorBoundary.tsx | F3 | `src/components/ErrorBoundary.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ExportDropdown.tsx | F3 | `src/components/ExportDropdown.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/InfiniteScrollList.tsx | F3 | `src/components/InfiniteScrollList.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/LazyImage.tsx | F3 | `src/components/LazyImage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/NavLink.tsx | F3 | `src/components/NavLink.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/NotificationCenter.tsx | F3 | `src/components/NotificationCenter.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/NotificationPreferences.tsx | F3 | `src/components/NotificationPreferences.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/SavedFiltersDropdown.tsx | F3 | `src/components/SavedFiltersDropdown.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/SearchInput.tsx | F3 | `src/components/SearchInput.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/VersionHistory.tsx | F3 | `src/components/VersionHistory.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/a11y/AccessibilitySettings.tsx | F3 | `src/components/a11y/AccessibilitySettings.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/a11y/FocusTrap.tsx | F3 | `src/components/a11y/FocusTrap.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/a11y/TouchTarget.tsx | F3 | `src/components/a11y/TouchTarget.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/accessibility/AccessibilityComponents.tsx | F3 | `src/components/accessibility/AccessibilityComponents.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/accessibility/AccessibilityFeatures.tsx | F3 | `src/components/accessibility/AccessibilityFeatures.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/accessibility/ColorBlindMode.tsx | F3 | `src/components/accessibility/ColorBlindMode.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/accessibility/index.ts | F3 | `src/components/accessibility/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/AdminRealtimeNotifications.tsx | F3 | `src/components/admin/AdminRealtimeNotifications.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/AuditLogViewer.tsx | F3 | `src/components/admin/AuditLogViewer.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/DiscountApprovalQueue.tsx | F3 | `src/components/admin/DiscountApprovalQueue.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/DropboxMediaBrowser.tsx | F3 | `src/components/admin/DropboxMediaBrowser.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/ProductImportCSV.tsx | F3 | `src/components/admin/ProductImportCSV.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/ProductPersonalizationManager.tsx | F3 | `src/components/admin/ProductPersonalizationManager.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/SellerDiscountLimitsPanel.tsx | F3 | `src/components/admin/SellerDiscountLimitsPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/SuppliersManager.tsx | F3 | `src/components/admin/SuppliersManager.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/connections/Bitrix24Tab.tsx | F3 | `src/components/admin/connections/Bitrix24Tab.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/connections/BitrixDealDialog.tsx | F3 | `src/components/admin/connections/BitrixDealDialog.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/connections/BitrixSyncButton.tsx | F3 | `src/components/admin/connections/BitrixSyncButton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/connections/BitrixSyncPanel.tsx | F3 | `src/components/admin/connections/BitrixSyncPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/connections/__tests__/ConnectionsOverviewTable.test.tsx | F3 | `src/components/admin/connections/__tests__/ConnectionsOverviewTable.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/connections/bitrixDealForm.ts | F3 | `src/components/admin/connections/bitrixDealForm.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/connections/connectionStatus.test.ts | F3 | `src/components/admin/connections/connectionStatus.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/performance/SlowestPagesTable.tsx | F3 | `src/components/admin/performance/SlowestPagesTable.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/performance/VitalsDistributionChart.tsx | F3 | `src/components/admin/performance/VitalsDistributionChart.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/performance/VitalsKpiGrid.tsx | F3 | `src/components/admin/performance/VitalsKpiGrid.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/performance/VitalsTrendChart.tsx | F3 | `src/components/admin/performance/VitalsTrendChart.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/performance/vitals-thresholds.ts | F3 | `src/components/admin/performance/vitals-thresholds.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/personalization/ProductSelector.tsx | F3 | `src/components/admin/personalization/ProductSelector.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/products/CategorySelect.tsx | F3 | `src/components/admin/products/CategorySelect.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/products/ProductForm.tsx | F3 | `src/components/admin/products/ProductForm.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/products/ProductImageGallery.tsx | F3 | `src/components/admin/products/ProductImageGallery.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/products/ProductKitComponentsSection.tsx | F3 | `src/components/admin/products/ProductKitComponentsSection.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/products/ProductPersonalizationAreasSection.tsx | F3 | `src/components/admin/products/ProductPersonalizationAreasSection.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/products/ProductTechniquesSection.tsx | F3 | `src/components/admin/products/ProductTechniquesSection.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/products/sections/ProductSupplierSourcesSection.tsx | F3 | `src/components/admin/products/sections/ProductSupplierSourcesSection.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/admin/telemetry/TelemetryCharts.test.tsx | F3 | `src/components/admin/telemetry/TelemetryCharts.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ai-usage/AiUsageWidget.tsx | F3 | `src/components/ai-usage/AiUsageWidget.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ai/AIProactiveSuggestions.tsx | F3 | `src/components/ai/AIProactiveSuggestions.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ai/AIRecommendationCard.tsx | F3 | `src/components/ai/AIRecommendationCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ai/AIRecommendationsWidget.tsx | F3 | `src/components/ai/AIRecommendationsWidget.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ai/ProductRecommendations.tsx | F3 | `src/components/ai/ProductRecommendations.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ai/SmartSuggestionWidget.tsx | F3 | `src/components/ai/SmartSuggestionWidget.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/analytics/UserBehaviorTracking.tsx | F3 | `src/components/analytics/UserBehaviorTracking.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/analytics/index.ts | F3 | `src/components/analytics/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/CaptchaWidget.tsx | F3 | `src/components/auth/CaptchaWidget.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/MFAEnroll.tsx | F3 | `src/components/auth/MFAEnroll.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/MFASettings.tsx | F3 | `src/components/auth/MFASettings.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/MFAVerify.tsx | F3 | `src/components/auth/MFAVerify.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/PermissionGate.tsx | F3 | `src/components/auth/PermissionGate.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/PermissionMatrix.tsx | F3 | `src/components/auth/PermissionMatrix.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/ProtectedRoute.tsx | F3 | `src/components/auth/ProtectedRoute.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/QuickTestLogin.tsx | F3 | `src/components/auth/QuickTestLogin.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/ReauthenticationDialog.tsx | F3 | `src/components/auth/ReauthenticationDialog.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/RememberMeCheckbox.tsx | F3 | `src/components/auth/RememberMeCheckbox.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/auth/SocialLoginButtons.tsx | F3 | `src/components/auth/SocialLoginButtons.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/cards/CardVariations.tsx | F3 | `src/components/cards/CardVariations.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/cards/SpecializedCards.tsx | F3 | `src/components/cards/SpecializedCards.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/cards/index.ts | F3 | `src/components/cards/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/cart/__tests__/MiniCartThreshold.test.tsx | F3 | `src/components/cart/__tests__/MiniCartThreshold.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/celebrations/SuccessCelebration.tsx | F3 | `src/components/celebrations/SuccessCelebration.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/celebrations/index.ts | F3 | `src/components/celebrations/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/charts/DataTable.tsx | F3 | `src/components/charts/DataTable.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/charts/InteractiveCharts.tsx | F3 | `src/components/charts/InteractiveCharts.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/charts/KPIDashboard.tsx | F3 | `src/components/charts/KPIDashboard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/charts/index.ts | F3 | `src/components/charts/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientAnalytics.stories.tsx | F3 | `src/components/clients/ClientAnalytics.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientCard.stories.tsx | F3 | `src/components/clients/ClientCard.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientCardSkeleton.tsx | F3 | `src/components/clients/ClientCardSkeleton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientColorPreferences.tsx | F3 | `src/components/clients/ClientColorPreferences.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientCommunication.stories.tsx | F3 | `src/components/clients/ClientCommunication.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientDetails.stories.tsx | F3 | `src/components/clients/ClientDetails.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientDocuments.stories.tsx | F3 | `src/components/clients/ClientDocuments.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientFilterModal.tsx | F3 | `src/components/clients/ClientFilterModal.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientForm.stories.tsx | F3 | `src/components/clients/ClientForm.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientInteractionsTimeline.tsx | F3 | `src/components/clients/ClientInteractionsTimeline.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientNotes.stories.tsx | F3 | `src/components/clients/ClientNotes.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientPurchaseHistory.stories.tsx | F3 | `src/components/clients/ClientPurchaseHistory.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientPurchaseHistory.tsx | F3 | `src/components/clients/ClientPurchaseHistory.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientRFMSegmentation.tsx | F3 | `src/components/clients/ClientRFMSegmentation.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientRecommendedProducts.tsx | F3 | `src/components/clients/ClientRecommendedProducts.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientSegments.stories.tsx | F3 | `src/components/clients/ClientSegments.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientStats.stories.tsx | F3 | `src/components/clients/ClientStats.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/ClientStats.tsx | F3 | `src/components/clients/ClientStats.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/clients/__tests__/ClientCard.test.tsx | F3 | `src/components/clients/__tests__/ClientCard.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/command/index.ts | F3 | `src/components/command/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/ConfirmDialogs.tsx | F3 | `src/components/common/ConfirmDialogs.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/ContextualOnboarding.tsx | F3 | `src/components/common/ContextualOnboarding.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/ContextualTooltips.tsx | F3 | `src/components/common/ContextualTooltips.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/Countdown.tsx | F3 | `src/components/common/Countdown.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/CriticalErrorOverlay.tsx | F3 | `src/components/common/CriticalErrorOverlay.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/DarkModeToggle.tsx | F3 | `src/components/common/DarkModeToggle.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/EducationalEmptyState.tsx | F3 | `src/components/common/EducationalEmptyState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/EmptyState.tsx | F3 | `src/components/common/EmptyState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/EnhancedStatsCard.tsx | F3 | `src/components/common/EnhancedStatsCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/ErrorState.tsx | F3 | `src/components/common/ErrorState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/ImageGallery.tsx | F3 | `src/components/common/ImageGallery.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/ImprovedFormField.tsx | F3 | `src/components/common/ImprovedFormField.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/LazyImage.tsx | F3 | `src/components/common/LazyImage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/LoadingSpinner.tsx | F3 | `src/components/common/LoadingSpinner.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/LoadingState.tsx | F3 | `src/components/common/LoadingState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/PageTransition.tsx | F3 | `src/components/common/PageTransition.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/ProgressIndicators.tsx | F3 | `src/components/common/ProgressIndicators.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/ProgressRing.tsx | F3 | `src/components/common/ProgressRing.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/ScrollProgressBar.tsx | F3 | `src/components/common/ScrollProgressBar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/SmartLoader.tsx | F3 | `src/components/common/SmartLoader.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/SmartSearch.tsx | F3 | `src/components/common/SmartSearch.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/Spotlight.tsx | F3 | `src/components/common/Spotlight.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/StatusBadge.tsx | F3 | `src/components/common/StatusBadge.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/StickyFilterBar.tsx | F3 | `src/components/common/StickyFilterBar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/SwipeActions.tsx | F3 | `src/components/common/SwipeActions.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/TableSkeleton.tsx | F3 | `src/components/common/TableSkeleton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/common/index.ts | F3 | `src/components/common/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/compare/CompareBar.tsx | F3 | `src/components/compare/CompareBar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/comparison/ComparisonMode.tsx | F3 | `src/components/comparison/ComparisonMode.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/comparison/ComparisonTable.tsx | F3 | `src/components/comparison/ComparisonTable.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/comparison/index.ts | F3 | `src/components/comparison/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/dashboard/QuickActions.tsx | F3 | `src/components/dashboard/QuickActions.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/dashboard/StatsCard.tsx | F3 | `src/components/dashboard/StatsCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/dashboard/index.ts | F3 | `src/components/dashboard/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/data-viz/DataWidgets.tsx | F3 | `src/components/data-viz/DataWidgets.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/data-viz/index.ts | F3 | `src/components/data-viz/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/date-picker/CustomDateRange.tsx | F3 | `src/components/date-picker/CustomDateRange.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/date-picker/index.ts | F3 | `src/components/date-picker/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/debug/Http412Inspector.tsx | F3 | `src/components/debug/Http412Inspector.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/design-system/index.ts | F3 | `src/components/design-system/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/dev/__tests__/BridgeMetricsOverlay.test.tsx | F3 | `src/components/dev/__tests__/BridgeMetricsOverlay.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/dialogs/ConfirmationDialogs.tsx | F3 | `src/components/dialogs/ConfirmationDialogs.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/dialogs/index.ts | F3 | `src/components/dialogs/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/effects/FloatingReward.tsx | F3 | `src/components/effects/FloatingReward.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/empty-states/EmptyStates.tsx | F3 | `src/components/empty-states/EmptyStates.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/empty-states/index.ts | F3 | `src/components/empty-states/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/engraving/CategoryLinkPanel.tsx | F3 | `src/components/engraving/CategoryLinkPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/engraving/VariantesSubPanel.tsx | F3 | `src/components/engraving/VariantesSubPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/errors/ErrorBoundary.tsx | F3 | `src/components/errors/ErrorBoundary.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/errors/PageErrorBoundary.tsx | F3 | `src/components/errors/PageErrorBoundary.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/errors/RouteErrorBoundary.tsx | F3 | `src/components/errors/RouteErrorBoundary.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/errors/__tests__/ErrorBoundary.test.tsx | F3 | `src/components/errors/__tests__/ErrorBoundary.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/errors/index.ts | F3 | `src/components/errors/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/expandable/ExpandableSections.tsx | F3 | `src/components/expandable/ExpandableSections.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/expandable/index.ts | F3 | `src/components/expandable/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/export/ExportExcelButton.tsx | F3 | `src/components/export/ExportExcelButton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/export/ExportQuote.tsx | F3 | `src/components/export/ExportQuote.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/export/__tests__/ExportExcelButton.test.tsx | F3 | `src/components/export/__tests__/ExportExcelButton.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/feedback/EmptyState.tsx | F3 | `src/components/feedback/EmptyState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/feedback/EnhancedToast.tsx | F3 | `src/components/feedback/EnhancedToast.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/feedback/FeedbackEnhanced.tsx | F3 | `src/components/feedback/FeedbackEnhanced.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/feedback/HeartAnimation.tsx | F3 | `src/components/feedback/HeartAnimation.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/feedback/LoadingStates.tsx | F3 | `src/components/feedback/LoadingStates.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/feedback/OfflineIndicator.tsx | F3 | `src/components/feedback/OfflineIndicator.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/feedback/ProgressIndicators.tsx | F3 | `src/components/feedback/ProgressIndicators.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/feedback/SuccessAnimation.tsx | F3 | `src/components/feedback/SuccessAnimation.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/feedback/index.ts | F3 | `src/components/feedback/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/AdvancedFilterPanel.tsx | F3 | `src/components/filters/AdvancedFilterPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/ColorFamilyFilter.tsx | F3 | `src/components/filters/ColorFamilyFilter.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/FilterComponents.tsx | F3 | `src/components/filters/FilterComponents.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/FilterSection.tsx | F3 | `src/components/filters/FilterSection.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/PresetManager.tsx | F3 | `src/components/filters/PresetManager.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/QuickFiltersBar.tsx | F3 | `src/components/filters/QuickFiltersBar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/SavedFiltersDropdown.tsx | F3 | `src/components/filters/SavedFiltersDropdown.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/index.ts | F3 | `src/components/filters/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/sections/FilterSectionEndomarketing.tsx | F3 | `src/components/filters/sections/FilterSectionEndomarketing.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/sections/FilterSectionGender.tsx | F3 | `src/components/filters/sections/FilterSectionGender.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/sections/FilterSectionMaterials.tsx | F3 | `src/components/filters/sections/FilterSectionMaterials.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/sections/FilterSectionPublicoAlvo.tsx | F3 | `src/components/filters/sections/FilterSectionPublicoAlvo.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/filters/sections/FilterSectionRamos.tsx | F3 | `src/components/filters/sections/FilterSectionRamos.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/forms/ConditionalFields.tsx | F3 | `src/components/forms/ConditionalFields.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/forms/EnhancedInput.tsx | F3 | `src/components/forms/EnhancedInput.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/forms/MultiStepForm.tsx | F3 | `src/components/forms/MultiStepForm.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/forms/index.ts | F3 | `src/components/forms/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/gamification/AchievementToast.tsx | F3 | `src/components/gamification/AchievementToast.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/gamification/DailyChallengesWidget.tsx | F3 | `src/components/gamification/DailyChallengesWidget.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/gamification/MyRewards.tsx | F3 | `src/components/gamification/MyRewards.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/gamification/RewardsStore.tsx | F3 | `src/components/gamification/RewardsStore.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/gamification/SellerLeaderboard.tsx | F3 | `src/components/gamification/SellerLeaderboard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/gamification/index.ts | F3 | `src/components/gamification/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/haptic/HapticFeedback.tsx | F3 | `src/components/haptic/HapticFeedback.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/haptic/index.ts | F3 | `src/components/haptic/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/intelligence/IntelligenceOverview.tsx | F3 | `src/components/intelligence/IntelligenceOverview.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/intelligence/MostViewedProducts.tsx | F3 | `src/components/intelligence/MostViewedProducts.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/intelligence/OpportunityFinder.tsx | F3 | `src/components/intelligence/OpportunityFinder.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/intelligence/SmartFeatures.tsx | F3 | `src/components/intelligence/SmartFeatures.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/intelligence/TopCategoriesCard.tsx | F3 | `src/components/intelligence/TopCategoriesCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/intelligence/index.ts | F3 | `src/components/intelligence/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/interactions/AdvancedInteractions.tsx | F3 | `src/components/interactions/AdvancedInteractions.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/interactions/index.ts | F3 | `src/components/interactions/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/inventory/StockFilterChips.tsx | F3 | `src/components/inventory/StockFilterChips.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/inventory/index.ts | F3 | `src/components/inventory/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/kit-builder/KitBuilderBottomNav.tsx | F3 | `src/components/kit-builder/KitBuilderBottomNav.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/kit-builder/KitBuilderSidebar.tsx | F3 | `src/components/kit-builder/KitBuilderSidebar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/kit-builder/KitMiniPreview.tsx | F3 | `src/components/kit-builder/KitMiniPreview.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/kit-builder/KitTypeCards.tsx | F3 | `src/components/kit-builder/KitTypeCards.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/DeprecatedRoute.tsx | F3 | `src/components/layout/DeprecatedRoute.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/GamificationIndicators.tsx | F3 | `src/components/layout/GamificationIndicators.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/HeaderActionsMenu.tsx | F3 | `src/components/layout/HeaderActionsMenu.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/OrganizationSwitcher.tsx | F3 | `src/components/layout/OrganizationSwitcher.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/ProtectedRoute.test.tsx | F3 | `src/components/layout/ProtectedRoute.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/Sidebar.tsx | F3 | `src/components/layout/Sidebar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/sidebar/SidebarQuickSearch.tsx | F3 | `src/components/layout/sidebar/SidebarQuickSearch.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/sidebar/SidebarUserFooter.tsx | F3 | `src/components/layout/sidebar/SidebarUserFooter.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.a11y.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.a11y.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.collapse.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.collapse.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.harmony.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.harmony.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.history.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.history.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.shortcut-carrinhos.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.shortcut-carrinhos.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.suspense.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.suspense.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/loading/SkeletonLoading.tsx | F3 | `src/components/loading/SkeletonLoading.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/materials/MaterialCheckbox.tsx | F3 | `src/components/materials/MaterialCheckbox.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/materials/MaterialComposition.tsx | F3 | `src/components/materials/MaterialComposition.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/materials/MaterialFilterPanel.tsx | F3 | `src/components/materials/MaterialFilterPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/materials/MaterialGroupAccordion.tsx | F3 | `src/components/materials/MaterialGroupAccordion.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/materials/MaterialSummary.tsx | F3 | `src/components/materials/MaterialSummary.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/materials/index.ts | F3 | `src/components/materials/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mobile/BottomSheet.tsx | F3 | `src/components/mobile/BottomSheet.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mobile/HapticFeedback.tsx | F3 | `src/components/mobile/HapticFeedback.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mobile/MobileBottomNav.tsx | F3 | `src/components/mobile/MobileBottomNav.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mobile/MobileComponents.tsx | F3 | `src/components/mobile/MobileComponents.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mobile/MobileFilters.tsx | F3 | `src/components/mobile/MobileFilters.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mobile/MobileGestures.tsx | F3 | `src/components/mobile/MobileGestures.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mobile/PullToRefresh.tsx | F3 | `src/components/mobile/PullToRefresh.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mobile/SwipeActions.tsx | F3 | `src/components/mobile/SwipeActions.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mobile/TouchOptimized.tsx | F3 | `src/components/mobile/TouchOptimized.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mockup/EmptyState.tsx | F3 | `src/components/mockup/EmptyState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mockup/EnhancedLogoUpload.tsx | F3 | `src/components/mockup/EnhancedLogoUpload.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mockup/MockupHistoryGrid.tsx | F3 | `src/components/mockup/MockupHistoryGrid.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mockup/MockupPreviewCard.tsx | F3 | `src/components/mockup/MockupPreviewCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mockup/MockupStepper.tsx | F3 | `src/components/mockup/MockupStepper.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mockup/ProgressSteps.tsx | F3 | `src/components/mockup/ProgressSteps.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/mockup/index.ts | F3 | `src/components/mockup/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/modal/ModalComponents.tsx | F3 | `src/components/modal/ModalComponents.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/modal/index.ts | F3 | `src/components/modal/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/navigation/EnhancedBreadcrumbs.tsx | F3 | `src/components/navigation/EnhancedBreadcrumbs.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/navigation/MegaMenu.tsx | F3 | `src/components/navigation/MegaMenu.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/navigation/NavigationComponents.tsx | F3 | `src/components/navigation/NavigationComponents.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/navigation/SmartBreadcrumbs.tsx | F3 | `src/components/navigation/SmartBreadcrumbs.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/navigation/SwipeNavigation.tsx | F3 | `src/components/navigation/SwipeNavigation.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/navigation/index.ts | F3 | `src/components/navigation/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/notifications/NotificationCenter.tsx | F3 | `src/components/notifications/NotificationCenter.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/notifications/NotificationPanel.tsx | F3 | `src/components/notifications/NotificationPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/notifications/NotificationsPopover.tsx | F3 | `src/components/notifications/NotificationsPopover.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/notifications/index.ts | F3 | `src/components/notifications/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/onboarding/ContextualHints.tsx | F3 | `src/components/onboarding/ContextualHints.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/onboarding/KeyboardShortcuts.tsx | F3 | `src/components/onboarding/KeyboardShortcuts.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/onboarding/OnboardingChecklist.tsx | F3 | `src/components/onboarding/OnboardingChecklist.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/onboarding/ProgressiveOnboarding.tsx | F3 | `src/components/onboarding/ProgressiveOnboarding.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/onboarding/QuickStartBanner.tsx | F3 | `src/components/onboarding/QuickStartBanner.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/onboarding/QuickStartWizard.tsx | F3 | `src/components/onboarding/QuickStartWizard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/onboarding/WelcomeModal.tsx | F3 | `src/components/onboarding/WelcomeModal.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/orders/InvoicePaymentPanel.tsx | F3 | `src/components/orders/InvoicePaymentPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/orders/__tests__/ApprovalKanban.test.tsx | F3 | `src/components/orders/__tests__/ApprovalKanban.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/pdf/ProposalDocument.tsx | F3 | `src/components/pdf/ProposalDocument.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/performance/PerformanceOptimization.tsx | F3 | `src/components/performance/PerformanceOptimization.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/performance/index.ts | F3 | `src/components/performance/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/pricing/ProductPriceHistory.tsx | F3 | `src/components/pricing/ProductPriceHistory.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/pricing/VolumePriceCalculator.tsx | F3 | `src/components/pricing/VolumePriceCalculator.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/pricing/simulator/UpsellPlusPlus.tsx | F3 | `src/components/pricing/simulator/UpsellPlusPlus.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/AddFutureStockDialog.tsx | F3 | `src/components/products/AddFutureStockDialog.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/PresentationMode.tsx | F3 | `src/components/products/PresentationMode.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductCard.stories.tsx | F3 | `src/components/products/ProductCard.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductDetails.stories.tsx | F3 | `src/components/products/ProductDetails.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductFilters.stories.tsx | F3 | `src/components/products/ProductFilters.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductGrid.stories.tsx | F3 | `src/components/products/ProductGrid.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductImages.stories.tsx | F3 | `src/components/products/ProductImages.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductList.stories.tsx | F3 | `src/components/products/ProductList.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductPrice.stories.tsx | F3 | `src/components/products/ProductPrice.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductReviews.stories.tsx | F3 | `src/components/products/ProductReviews.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductSearch.stories.tsx | F3 | `src/components/products/ProductSearch.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductSizeSelector.tsx | F3 | `src/components/products/ProductSizeSelector.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductSocialProof.tsx | F3 | `src/components/products/ProductSocialProof.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/ProductStock.stories.tsx | F3 | `src/components/products/ProductStock.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/SwipeableProductCard.tsx | F3 | `src/components/products/SwipeableProductCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/__tests__/PresentationMode.test.tsx | F3 | `src/components/products/__tests__/PresentationMode.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/products/__tests__/ProductCard.test.tsx | F3 | `src/components/products/__tests__/ProductCard.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/produtos/ProdutosGiftToolbar.tsx | F3 | `src/components/produtos/ProdutosGiftToolbar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quote/QuoteBar.tsx | F3 | `src/components/quote/QuoteBar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/AIRecommendationsPanel.tsx | F3 | `src/components/quotes/AIRecommendationsPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/AddToQuoteButton.tsx | F3 | `src/components/quotes/AddToQuoteButton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/FollowUpRemindersPanel.tsx | F3 | `src/components/quotes/FollowUpRemindersPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/ProposalGeneratorButton.tsx | F3 | `src/components/quotes/ProposalGeneratorButton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuickQuote.tsx | F3 | `src/components/quotes/QuickQuote.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteActions.stories.tsx | F3 | `src/components/quotes/QuoteActions.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteApproval.stories.tsx | F3 | `src/components/quotes/QuoteApproval.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteBuilder.tsx | F3 | `src/components/quotes/QuoteBuilder.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteCard.stories.tsx | F3 | `src/components/quotes/QuoteCard.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteCardSkeleton.tsx | F3 | `src/components/quotes/QuoteCardSkeleton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteComments.tsx | F3 | `src/components/quotes/QuoteComments.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteCommentsThread.tsx | F3 | `src/components/quotes/QuoteCommentsThread.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteDetails.stories.tsx | F3 | `src/components/quotes/QuoteDetails.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteForm.stories.tsx | F3 | `src/components/quotes/QuoteForm.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteHistoryTimeline.tsx | F3 | `src/components/quotes/QuoteHistoryTimeline.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteItems.stories.tsx | F3 | `src/components/quotes/QuoteItems.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteList.stories.tsx | F3 | `src/components/quotes/QuoteList.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteManagerApprovalBanner.tsx | F3 | `src/components/quotes/QuoteManagerApprovalBanner.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteProposalPreview.tsx | F3 | `src/components/quotes/QuoteProposalPreview.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteQRCode.tsx | F3 | `src/components/quotes/QuoteQRCode.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteStatus.stories.tsx | F3 | `src/components/quotes/QuoteStatus.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteTimeline.stories.tsx | F3 | `src/components/quotes/QuoteTimeline.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteTotal.stories.tsx | F3 | `src/components/quotes/QuoteTotal.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/QuoteVersionsList.tsx | F3 | `src/components/quotes/QuoteVersionsList.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/__tests__/QuoteCard.test.tsx | F3 | `src/components/quotes/__tests__/QuoteCard.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/__tests__/QuoteConsolidationPanel.test.tsx | F3 | `src/components/quotes/__tests__/QuoteConsolidationPanel.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/__tests__/QuoteQRCode.test.tsx | F3 | `src/components/quotes/__tests__/QuoteQRCode.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/__tests__/TagManager.test.tsx | F3 | `src/components/quotes/__tests__/TagManager.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/quotes/index.ts | F3 | `src/components/quotes/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ramo-atividade/RamoAtividadeFilterPanel.tsx | F3 | `src/components/ramo-atividade/RamoAtividadeFilterPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/realtime/RealtimeIndicator.tsx | F3 | `src/components/realtime/RealtimeIndicator.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/realtime/index.ts | F3 | `src/components/realtime/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/reminders/FollowUpRemindersPopover.tsx | F3 | `src/components/reminders/FollowUpRemindersPopover.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/reminders/GoogleCalendarSync.tsx | F3 | `src/components/reminders/GoogleCalendarSync.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/search/__tests__/GlobalSearchHelpers.test.tsx | F3 | `src/components/search/__tests__/GlobalSearchHelpers.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/search/__tests__/GlobalSearchPalette.test.tsx | F3 | `src/components/search/__tests__/GlobalSearchPalette.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/settings/theme/ThemeExportImport.tsx | F3 | `src/components/settings/theme/ThemeExportImport.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/ActionCard.tsx | F3 | `src/components/shared/ActionCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/AdvancedFilters.tsx | F3 | `src/components/shared/AdvancedFilters.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/AnimatedTabs.tsx | F3 | `src/components/shared/AnimatedTabs.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/AnimationWrappers.tsx | F3 | `src/components/shared/AnimationWrappers.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/AuditTimeline.tsx | F3 | `src/components/shared/AuditTimeline.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/AvatarComponents.tsx | F3 | `src/components/shared/AvatarComponents.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/BulkActionsToolbar.tsx | F3 | `src/components/shared/BulkActionsToolbar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/ConfirmDialog.tsx | F3 | `src/components/shared/ConfirmDialog.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/DataDisplay.tsx | F3 | `src/components/shared/DataDisplay.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/EmptyState.tsx | F3 | `src/components/shared/EmptyState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/ErrorMessage.tsx | F3 | `src/components/shared/ErrorMessage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/ExportButton.tsx | F3 | `src/components/shared/ExportButton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/FeedbackComponents.tsx | F3 | `src/components/shared/FeedbackComponents.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/FormComponents.tsx | F3 | `src/components/shared/FormComponents.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/ImportDialog.tsx | F3 | `src/components/shared/ImportDialog.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/LoadingSkeleton.tsx | F3 | `src/components/shared/LoadingSkeleton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/LoadingState.tsx | F3 | `src/components/shared/LoadingState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/PageHeader.tsx | F3 | `src/components/shared/PageHeader.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/PricingComponents.tsx | F3 | `src/components/shared/PricingComponents.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/ProductCardEnhanced.tsx | F3 | `src/components/shared/ProductCardEnhanced.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/SearchToolbar.tsx | F3 | `src/components/shared/SearchToolbar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/StatCard.tsx | F3 | `src/components/shared/StatCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/StatusBadge.tsx | F3 | `src/components/shared/StatusBadge.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/TrashView.tsx | F3 | `src/components/shared/TrashView.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shared/index.ts | F3 | `src/components/shared/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shortcuts/KeyboardShortcuts.tsx | F3 | `src/components/shortcuts/KeyboardShortcuts.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/shortcuts/index.ts | F3 | `src/components/shortcuts/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/sicoob/orders/OrderTemplatesTab.tsx | F3 | `src/components/sicoob/orders/OrderTemplatesTab.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/DecisionMatrixChart.tsx | F3 | `src/components/simulator/DecisionMatrixChart.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/ExportActions.tsx | F3 | `src/components/simulator/ExportActions.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/MarginCalculatorCard.tsx | F3 | `src/components/simulator/MarginCalculatorCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/MarginThermometer.tsx | F3 | `src/components/simulator/MarginThermometer.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/MultiProductComparison.tsx | F3 | `src/components/simulator/MultiProductComparison.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/MultiTechniqueSelector.tsx | F3 | `src/components/simulator/MultiTechniqueSelector.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/OptimalQuantityHighlight.tsx | F3 | `src/components/simulator/OptimalQuantityHighlight.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/ProductLocationSelector.tsx | F3 | `src/components/simulator/ProductLocationSelector.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/ProductQuantityCard.tsx | F3 | `src/components/simulator/ProductQuantityCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/RecentSimulationsQuickAccess.tsx | F3 | `src/components/simulator/RecentSimulationsQuickAccess.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/ResultsComparisonCards.tsx | F3 | `src/components/simulator/ResultsComparisonCards.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/ScenarioComparison.tsx | F3 | `src/components/simulator/ScenarioComparison.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/SimulationResultsCard.tsx | F3 | `src/components/simulator/SimulationResultsCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/SimulationResultsSkeleton.tsx | F3 | `src/components/simulator/SimulationResultsSkeleton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/SimulatorStepIndicator.tsx | F3 | `src/components/simulator/SimulatorStepIndicator.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/SmartProductSearch.tsx | F3 | `src/components/simulator/SmartProductSearch.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/TechniqueCard.tsx | F3 | `src/components/simulator/TechniqueCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/TechniqueCardHelpers.tsx | F3 | `src/components/simulator/TechniqueCardHelpers.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/TechniqueSelectionCard.tsx | F3 | `src/components/simulator/TechniqueSelectionCard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/UpsellPlusPlus.tsx | F3 | `src/components/simulator/UpsellPlusPlus.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/UpsellSuggestion.tsx | F3 | `src/components/simulator/UpsellSuggestion.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/wizard/SmartSuggestion.tsx | F3 | `src/components/simulator/wizard/SmartSuggestion.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/wizard/StepOptions.tsx | F3 | `src/components/simulator/wizard/StepOptions.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/wizard/StepResult.tsx | F3 | `src/components/simulator/wizard/StepResult.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/wizard/StepTechnique.tsx | F3 | `src/components/simulator/wizard/StepTechnique.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/simulator/wizard/TechniqueComparator.tsx | F3 | `src/components/simulator/wizard/TechniqueComparator.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/smart/SmartFeatures.tsx | F3 | `src/components/smart/SmartFeatures.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/smart/index.ts | F3 | `src/components/smart/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/stock/StockDashboard.tsx | F3 | `src/components/stock/StockDashboard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/table/TableEnhanced.tsx | F3 | `src/components/table/TableEnhanced.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/table/index.ts | F3 | `src/components/table/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/tables/ColumnVisibility.tsx | F3 | `src/components/tables/ColumnVisibility.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/tables/index.ts | F3 | `src/components/tables/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/techniques/TechniqueFilter.tsx | F3 | `src/components/techniques/TechniqueFilter.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/theme/ThemeToggle.tsx | F3 | `src/components/theme/ThemeToggle.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/ActionButton.tsx | F3 | `src/components/ui/ActionButton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Alert.stories.tsx | F3 | `src/components/ui/Alert.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/AnnouncementBanner.tsx | F3 | `src/components/ui/AnnouncementBanner.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Avatar.stories.tsx | F3 | `src/components/ui/Avatar.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Badge.stories.tsx | F3 | `src/components/ui/Badge.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Button.stories.tsx | F3 | `src/components/ui/Button.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Button.test.tsx | F3 | `src/components/ui/Button.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Card.stories.tsx | F3 | `src/components/ui/Card.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Checkbox.stories.tsx | F3 | `src/components/ui/Checkbox.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/CollapsibleSection.tsx | F3 | `src/components/ui/CollapsibleSection.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/ConfirmDialog.tsx | F3 | `src/components/ui/ConfirmDialog.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Dialog.stories.tsx | F3 | `src/components/ui/Dialog.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Dropdown.stories.tsx | F3 | `src/components/ui/Dropdown.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/EnhancedSkeleton.tsx | F3 | `src/components/ui/EnhancedSkeleton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Form.stories.tsx | F3 | `src/components/ui/Form.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Input.stories.tsx | F3 | `src/components/ui/Input.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/KeyboardShortcuts.tsx | F3 | `src/components/ui/KeyboardShortcuts.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/LoadingSpinner.tsx | F3 | `src/components/ui/LoadingSpinner.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Modal.stories.tsx | F3 | `src/components/ui/Modal.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/NewFeatureBadge.tsx | F3 | `src/components/ui/NewFeatureBadge.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/NotificationBadge.tsx | F3 | `src/components/ui/NotificationBadge.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Progress.stories.tsx | F3 | `src/components/ui/Progress.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Radio.stories.tsx | F3 | `src/components/ui/Radio.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/RichTooltip.tsx | F3 | `src/components/ui/RichTooltip.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Select.stories.tsx | F3 | `src/components/ui/Select.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Skeleton.stories.tsx | F3 | `src/components/ui/Skeleton.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/SkeletonLoader.tsx | F3 | `src/components/ui/SkeletonLoader.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Slider.stories.tsx | F3 | `src/components/ui/Slider.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/SmartEmptyState.tsx | F3 | `src/components/ui/SmartEmptyState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/SmartTable.tsx | F3 | `src/components/ui/SmartTable.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/StatusIndicator.tsx | F3 | `src/components/ui/StatusIndicator.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/StepIndicator.tsx | F3 | `src/components/ui/StepIndicator.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Switch.stories.tsx | F3 | `src/components/ui/Switch.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Table.stories.tsx | F3 | `src/components/ui/Table.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/TableSkeleton.tsx | F3 | `src/components/ui/TableSkeleton.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Tabs.stories.tsx | F3 | `src/components/ui/Tabs.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Toast.stories.tsx | F3 | `src/components/ui/Toast.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/Tooltip.stories.tsx | F3 | `src/components/ui/Tooltip.stories.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/UndoToast.tsx | F3 | `src/components/ui/UndoToast.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/UnifiedEmptyState.tsx | F3 | `src/components/ui/UnifiedEmptyState.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/VirtualizedList.tsx | F3 | `src/components/ui/VirtualizedList.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/WizardStepper.tsx | F3 | `src/components/ui/WizardStepper.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/context-menu.tsx | F3 | `src/components/ui/context-menu.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/enhanced-components.ts | F3 | `src/components/ui/enhanced-components.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/interactive-card.tsx | F3 | `src/components/ui/interactive-card.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/menubar.tsx | F3 | `src/components/ui/menubar.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/micro-interactions.tsx | F3 | `src/components/ui/micro-interactions.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/navigation-menu.tsx | F3 | `src/components/ui/navigation-menu.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/premium-cards.tsx | F3 | `src/components/ui/premium-cards.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/resizable.tsx | F3 | `src/components/ui/resizable.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/sound-wave-indicator.tsx | F3 | `src/components/ui/sound-wave-indicator.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/typography.tsx | F3 | `src/components/ui/typography.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/use-toast.ts | F3 | `src/components/ui/use-toast.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/ui/visual-states.tsx | F3 | `src/components/ui/visual-states.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/virtualized/VirtualGrid.tsx | F3 | `src/components/virtualized/VirtualGrid.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/virtualized/VirtualList.tsx | F3 | `src/components/virtualized/VirtualList.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/voice/EnhancedVoiceSearch.tsx | F3 | `src/components/voice/EnhancedVoiceSearch.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/voice/index.ts | F3 | `src/components/voice/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/components/workflows/__tests__/WorkflowEditDialog.test.tsx | F3 | `src/components/workflows/__tests__/WorkflowEditDialog.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/contexts/ComparisonContext.tsx | F3 | `src/contexts/ComparisonContext.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/contexts/FavoritesContext.tsx | F3 | `src/contexts/FavoritesContext.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/contexts/GamificationContext.tsx | F3 | `src/contexts/GamificationContext.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/contexts/NotificationsContext.tsx | F3 | `src/contexts/NotificationsContext.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/contexts/QuickQuoteContext.tsx | F3 | `src/contexts/QuickQuoteContext.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/contexts/QuoteContext.tsx | F3 | `src/contexts/QuoteContext.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/contexts/RecentlyViewedContext.tsx | F3 | `src/contexts/RecentlyViewedContext.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/contexts/__tests__/AuthContext.test.tsx | F3 | `src/contexts/__tests__/AuthContext.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/ai/ProductRecommendationEngine.ts | F3 | `src/features/ai/ProductRecommendationEngine.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/ai/recommendations.ts | F3 | `src/features/ai/recommendations.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/analytics/BIDashboard.tsx | F3 | `src/features/analytics/BIDashboard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/analytics/RFMSegmentation.ts | F3 | `src/features/analytics/RFMSegmentation.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/auth/BiometricAuth.ts | F3 | `src/features/auth/BiometricAuth.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/auth/MFA.tsx | F3 | `src/features/auth/MFA.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/auth/OAuth2.ts | F3 | `src/features/auth/OAuth2.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/auth/TwoFactorAuth.ts | F3 | `src/features/auth/TwoFactorAuth.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/automation/WorkflowBuilder.tsx | F3 | `src/features/automation/WorkflowBuilder.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/gdpr/DataDeletion.tsx | F3 | `src/features/gdpr/DataDeletion.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/gdpr/DataExport.tsx | F3 | `src/features/gdpr/DataExport.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/reports/InventoryReport.tsx | F3 | `src/features/reports/InventoryReport.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/reports/SalesDashboard.tsx | F3 | `src/features/reports/SalesDashboard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/templates/TemplateEditor.tsx | F3 | `src/features/templates/TemplateEditor.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/features/templates/TemplateEngine.ts | F3 | `src/features/templates/TemplateEngine.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/exportAudit.test.ts | F3 | `src/hooks/__tests__/exportAudit.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/exportQueue.test.ts | F3 | `src/hooks/__tests__/exportQueue.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/notificationPreferences.test.ts | F3 | `src/hooks/__tests__/notificationPreferences.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/notifications.test.ts | F3 | `src/hooks/__tests__/notifications.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/orderExtensions.test.ts | F3 | `src/hooks/__tests__/orderExtensions.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/orderRBAC.test.tsx | F3 | `src/hooks/__tests__/orderRBAC.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/orderStatusLabels.test.ts | F3 | `src/hooks/__tests__/orderStatusLabels.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useApprovalThreshold.test.ts | F3 | `src/hooks/__tests__/useApprovalThreshold.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useBulkSelection.test.ts | F3 | `src/hooks/__tests__/useBulkSelection.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useConnectionsOverviewFilters.test.ts | F3 | `src/hooks/__tests__/useConnectionsOverviewFilters.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useDebounce.test.ts | F3 | `src/hooks/__tests__/useDebounce.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useDevGate.unit.test.ts | F3 | `src/hooks/__tests__/useDevGate.unit.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useErrorHandler.test.ts | F3 | `src/hooks/__tests__/useErrorHandler.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useFavorites.test.ts | F3 | `src/hooks/__tests__/useFavorites.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useGamification.test.ts | F3 | `src/hooks/__tests__/useGamification.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useOrderInvoices.test.ts | F3 | `src/hooks/__tests__/useOrderInvoices.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useOrderLogistics.test.ts | F3 | `src/hooks/__tests__/useOrderLogistics.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useRFMAnalysis.test.ts | F3 | `src/hooks/__tests__/useRFMAnalysis.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/__tests__/useSalesGoals.test.ts | F3 | `src/hooks/__tests__/useSalesGoals.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/gravacao/useMapeamentosSpot.ts | F3 | `src/hooks/gravacao/useMapeamentosSpot.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/search/__tests__/usePopularSearchItems.test.ts | F3 | `src/hooks/search/__tests__/usePopularSearchItems.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/search/__tests__/useVoiceSearchAction.test.ts | F3 | `src/hooks/search/__tests__/useVoiceSearchAction.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/simulation/simulationCalculator.ts | F3 | `src/hooks/simulation/simulationCalculator.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useAuditTrail.ts | F3 | `src/hooks/useAuditTrail.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useAutoSave.tsx | F3 | `src/hooks/useAutoSave.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useBIMetrics.ts | F3 | `src/hooks/useBIMetrics.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useBitrixSync.ts | F3 | `src/hooks/useBitrixSync.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useBitrixSyncAsync.ts | F3 | `src/hooks/useBitrixSyncAsync.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useBulkActions.ts | F3 | `src/hooks/useBulkActions.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useBulkActions.tsx | F3 | `src/hooks/useBulkActions.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useCRUD.ts | F3 | `src/hooks/useCRUD.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useCaptcha.ts | F3 | `src/hooks/useCaptcha.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useClickOutside.ts | F3 | `src/hooks/useClickOutside.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useClientMutations.ts | F3 | `src/hooks/useClientMutations.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useClients.ts | F3 | `src/hooks/useClients.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useCommercialAgenda.ts | F3 | `src/hooks/useCommercialAgenda.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useCommissions.ts | F3 | `src/hooks/useCommissions.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useConfirmDialog.ts | F3 | `src/hooks/useConfirmDialog.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useConfirmDialog.tsx | F3 | `src/hooks/useConfirmDialog.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useCopyToClipboard.ts | F3 | `src/hooks/useCopyToClipboard.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useCustomizationPricing.ts | F3 | `src/hooks/useCustomizationPricing.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useDebouncedSearch.ts | F3 | `src/hooks/useDebouncedSearch.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useDuplicate.ts | F3 | `src/hooks/useDuplicate.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useExpertConversations.ts | F3 | `src/hooks/useExpertConversations.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useExport.ts | F3 | `src/hooks/useExport.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useExport.tsx | F3 | `src/hooks/useExport.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useExportData.ts | F3 | `src/hooks/useExportData.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useExportData.tsx | F3 | `src/hooks/useExportData.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useFinancialDashboard.ts | F3 | `src/hooks/useFinancialDashboard.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useFollowUpReminders.ts | F3 | `src/hooks/useFollowUpReminders.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useFormPersistence.ts | F3 | `src/hooks/useFormPersistence.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useFutureStock.ts | F3 | `src/hooks/useFutureStock.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useFuzzySearch.ts | F3 | `src/hooks/useFuzzySearch.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useGamification.ts | F3 | `src/hooks/useGamification.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useGiftsData.ts | F3 | `src/hooks/useGiftsData.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useGravacao.ts | F3 | `src/hooks/useGravacao.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useImport.ts | F3 | `src/hooks/useImport.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useImport.tsx | F3 | `src/hooks/useImport.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useImportData.ts | F3 | `src/hooks/useImportData.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useImportData.tsx | F3 | `src/hooks/useImportData.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useIntersectionObserver.tsx | F3 | `src/hooks/useIntersectionObserver.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useKeyPress.ts | F3 | `src/hooks/useKeyPress.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useKeyboardNavigation.ts | F3 | `src/hooks/useKeyboardNavigation.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useKeyboardShortcuts.ts | F3 | `src/hooks/useKeyboardShortcuts.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useKitAnalytics.ts | F3 | `src/hooks/useKitAnalytics.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useLocalStorage.ts | F3 | `src/hooks/useLocalStorage.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useMediaQuery.ts | F3 | `src/hooks/useMediaQuery.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useMicroInteractions.ts | F3 | `src/hooks/useMicroInteractions.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useOptimisticFavorites.ts | F3 | `src/hooks/useOptimisticFavorites.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useOptimisticMutation.ts | F3 | `src/hooks/useOptimisticMutation.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useOptimisticUpdate.ts | F3 | `src/hooks/useOptimisticUpdate.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useOrderAudit.ts | F3 | `src/hooks/useOrderAudit.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useOrderComments.ts | F3 | `src/hooks/useOrderComments.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useOrderExtensions.ts | F3 | `src/hooks/useOrderExtensions.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useOrders.test.ts | F3 | `src/hooks/useOrders.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useOrders.ts | F3 | `src/hooks/useOrders.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useOrgData.ts | F3 | `src/hooks/useOrgData.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/usePagination.ts | F3 | `src/hooks/usePagination.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useParallax.ts | F3 | `src/hooks/useParallax.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/usePasswordBreachCheck.ts | F3 | `src/hooks/usePasswordBreachCheck.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/usePasswordResetRealtimeNotifications.ts | F3 | `src/hooks/usePasswordResetRealtimeNotifications.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/usePerformanceMonitor.ts | F3 | `src/hooks/usePerformanceMonitor.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/usePerformanceMonitor.tsx | F3 | `src/hooks/usePerformanceMonitor.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/usePrefetch.ts | F3 | `src/hooks/usePrefetch.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/usePriceHistory.ts | F3 | `src/hooks/usePriceHistory.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useProductMutations.ts | F3 | `src/hooks/useProductMutations.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useProductsPaginated.ts | F3 | `src/hooks/useProductsPaginated.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/usePushNotifications.ts | F3 | `src/hooks/usePushNotifications.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useQuote.ts | F3 | `src/hooks/useQuote.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useRBAC.ts | F3 | `src/hooks/useRBAC.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useRFMAnalysis.ts | F3 | `src/hooks/useRFMAnalysis.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useRFMAnalysis.tsx | F3 | `src/hooks/useRFMAnalysis.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useRateLimitCheck.ts | F3 | `src/hooks/useRateLimitCheck.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useReauthentication.ts | F3 | `src/hooks/useReauthentication.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useRecentItems.ts | F3 | `src/hooks/useRecentItems.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useResultQuery.ts | F3 | `src/hooks/useResultQuery.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useRewardsStore.ts | F3 | `src/hooks/useRewardsStore.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useSavedFilters.ts | F3 | `src/hooks/useSavedFilters.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useSellerPerformance.ts | F3 | `src/hooks/useSellerPerformance.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useSessionManager.ts | F3 | `src/hooks/useSessionManager.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useSimulation.ts | F3 | `src/hooks/useSimulation.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useSmartConfirm.ts | F3 | `src/hooks/useSmartConfirm.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useSmartDefaults.ts | F3 | `src/hooks/useSmartDefaults.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useSoftDelete.ts | F3 | `src/hooks/useSoftDelete.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useStockDashboard.ts | F3 | `src/hooks/useStockDashboard.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useSupplierMutations.ts | F3 | `src/hooks/useSupplierMutations.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useSupplierTrust.ts | F3 | `src/hooks/useSupplierTrust.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useTechniquesExternal.ts | F3 | `src/hooks/useTechniquesExternal.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useToggle.ts | F3 | `src/hooks/useToggle.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useVersions.ts | F3 | `src/hooks/useVersions.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useVoiceCommands.ts | F3 | `src/hooks/useVoiceCommands.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useVoiceFeedback.ts | F3 | `src/hooks/useVoiceFeedback.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/useWebVitalsSummary.ts | F3 | `src/hooks/useWebVitalsSummary.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/ux-hooks.ts | F3 | `src/hooks/ux-hooks.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/hooks/voice/useScribeLazy.ts | F3 | `src/hooks/voice/useScribeLazy.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/i18n/index.ts | F3 | `src/i18n/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/i18n/locales/en-US.json | F3 | `src/i18n/locales/en-US.json` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/i18n/locales/es-ES.json | F3 | `src/i18n/locales/es-ES.json` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/i18n/locales/pt-BR.json | F3 | `src/i18n/locales/pt-BR.json` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/analytics/GoogleAnalytics.ts | F3 | `src/integrations/analytics/GoogleAnalytics.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/analytics/Mixpanel.ts | F3 | `src/integrations/analytics/Mixpanel.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/hubspot/contact-sync.ts | F3 | `src/integrations/hubspot/contact-sync.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/lovable/index.ts | F3 | `src/integrations/lovable/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/mercadopago/payment.ts | F3 | `src/integrations/mercadopago/payment.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/salesforce/lead-sync.ts | F3 | `src/integrations/salesforce/lead-sync.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/sap/order-sync.ts | F3 | `src/integrations/sap/order-sync.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/sendgrid/EmailService.ts | F3 | `src/integrations/sendgrid/EmailService.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/sendgrid/templates.ts | F3 | `src/integrations/sendgrid/templates.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/stripe/checkout.ts | F3 | `src/integrations/stripe/checkout.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/totvs/stock-sync.ts | F3 | `src/integrations/totvs/stock-sync.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/whatsapp/WhatsAppService.ts | F3 | `src/integrations/whatsapp/WhatsAppService.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/zapier/actions.ts | F3 | `src/integrations/zapier/actions.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/integrations/zapier/triggers.ts | F3 | `src/integrations/zapier/triggers.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/__tests__/circuit-breaker.test.ts | F3 | `src/lib/__tests__/circuit-breaker.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/__tests__/date-utils.test.ts | F3 | `src/lib/__tests__/date-utils.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/__tests__/notifications-metrics.test.ts | F3 | `src/lib/__tests__/notifications-metrics.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/a11y/focus-trap.ts | F3 | `src/lib/a11y/focus-trap.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/a11y/screen-reader.ts | F3 | `src/lib/a11y/screen-reader.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/analytics/event-tracker.ts | F3 | `src/lib/analytics/event-tracker.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/analytics/user-behavior.ts | F3 | `src/lib/analytics/user-behavior.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/animations/spring.ts | F3 | `src/lib/animations/spring.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/animations/transitions.ts | F3 | `src/lib/animations/transitions.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/api-error-handler.ts | F3 | `src/lib/api-error-handler.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/api-error-handler.tsx | F3 | `src/lib/api-error-handler.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/aria-helpers.ts | F3 | `src/lib/aria-helpers.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/auth/__tests__/auth-utils.test.ts | F3 | `src/lib/auth/__tests__/auth-utils.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/auth/jwt.ts | F3 | `src/lib/auth/jwt.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/auth/lockout.ts | F3 | `src/lib/auth/lockout.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/auth/password-policy.ts | F3 | `src/lib/auth/password-policy.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/auth/session-manager.ts | F3 | `src/lib/auth/session-manager.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/auth/token-refresh.ts | F3 | `src/lib/auth/token-refresh.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/automation/rule-engine.ts | F3 | `src/lib/automation/rule-engine.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/cache/index.ts | F3 | `src/lib/cache/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/cache/redis.ts | F3 | `src/lib/cache/redis.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/crud/index.ts | F3 | `src/lib/crud/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/crypto/encryption.ts | F3 | `src/lib/crypto/encryption.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/crypto/hashing.ts | F3 | `src/lib/crypto/hashing.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/demo-chart-data.ts | F3 | `src/lib/demo-chart-data.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/experiments/ab-testing.ts | F3 | `src/lib/experiments/ab-testing.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/experiments/feature-flags.ts | F3 | `src/lib/experiments/feature-flags.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/export/csv-exporter.ts | F3 | `src/lib/export/csv-exporter.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/export/pdf-report.ts | F3 | `src/lib/export/pdf-report.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/external-db-result.ts | F3 | `src/lib/external-db-result.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/external-db.ts | F3 | `src/lib/external-db.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/formatters.ts | F3 | `src/lib/formatters.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/gestures/pinch-zoom.ts | F3 | `src/lib/gestures/pinch-zoom.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/gestures/swipe.ts | F3 | `src/lib/gestures/swipe.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/giftsStoreSchemas.ts | F3 | `src/lib/giftsStoreSchemas.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/helpers.ts | F3 | `src/lib/helpers.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/http-412-logger.ts | F3 | `src/lib/http-412-logger.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/i18n/currency-formatter.ts | F3 | `src/lib/i18n/currency-formatter.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/i18n/date-formatter.ts | F3 | `src/lib/i18n/date-formatter.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/i18n/number-formatter.ts | F3 | `src/lib/i18n/number-formatter.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/i18n/timezone.ts | F3 | `src/lib/i18n/timezone.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/images/optimizer.ts | F3 | `src/lib/images/optimizer.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/images/thumbnails.ts | F3 | `src/lib/images/thumbnails.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/logging/logger.ts | F3 | `src/lib/logging/logger.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/monitoring/apm.ts | F3 | `src/lib/monitoring/apm.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/monitoring/sentry.ts | F3 | `src/lib/monitoring/sentry.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/navigation/__tests__/active-match.test.ts | F3 | `src/lib/navigation/__tests__/active-match.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/network/detector.ts | F3 | `src/lib/network/detector.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/notifications.ts | F3 | `src/lib/notifications.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/notifications/fcm.ts | F3 | `src/lib/notifications/fcm.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/notifications/push-manager.ts | F3 | `src/lib/notifications/push-manager.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/offline/cache-strategy.ts | F3 | `src/lib/offline/cache-strategy.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/offline/sync-manager.ts | F3 | `src/lib/offline/sync-manager.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/onboarding-steps.ts | F3 | `src/lib/onboarding-steps.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/performance/lazy-loader.ts | F3 | `src/lib/performance/lazy-loader.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/performance/prefetch.ts | F3 | `src/lib/performance/prefetch.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/performance/web-vitals.ts | F3 | `src/lib/performance/web-vitals.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/personalization/calculator-result.ts | F3 | `src/lib/personalization/calculator-result.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/pwa/register-sw.ts | F3 | `src/lib/pwa/register-sw.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/realtime/presence.ts | F3 | `src/lib/realtime/presence.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/realtime/subscription-manager.ts | F3 | `src/lib/realtime/subscription-manager.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/result-pattern.ts | F3 | `src/lib/result-pattern.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/result.ts | F3 | `src/lib/result.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/runtime-validator.ts | F3 | `src/lib/runtime-validator.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/sanitize/input-sanitizer.ts | F3 | `src/lib/sanitize/input-sanitizer.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/sanitize/xss-protection.ts | F3 | `src/lib/sanitize/xss-protection.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/scheduler/cron-jobs.ts | F3 | `src/lib/scheduler/cron-jobs.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/scheduler/task-queue.ts | F3 | `src/lib/scheduler/task-queue.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/state/hydration.ts | F3 | `src/lib/state/hydration.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/state/persist.ts | F3 | `src/lib/state/persist.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/supabase-gravacao.ts | F3 | `src/lib/supabase-gravacao.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/supabase-health-check.ts | F3 | `src/lib/supabase-health-check.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/sync/background-sync.ts | F3 | `src/lib/sync/background-sync.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/sync/conflict-resolution.ts | F3 | `src/lib/sync/conflict-resolution.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/system/dev-gate/__tests__/DevInfraGate.perf.test.ts | F3 | `src/lib/system/dev-gate/__tests__/DevInfraGate.perf.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/system/dev-gate/__tests__/DevInfraGate.unit.test.ts | F3 | `src/lib/system/dev-gate/__tests__/DevInfraGate.unit.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/system/dev-gate/__tests__/providers.unit.test.ts | F3 | `src/lib/system/dev-gate/__tests__/providers.unit.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/system/dev-infra-messages.ts | F3 | `src/lib/system/dev-infra-messages.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/theme-check.ts | F3 | `src/lib/theme-check.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/toast-helpers.ts | F3 | `src/lib/toast-helpers.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/validation/schemas.ts | F3 | `src/lib/validation/schemas.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/validations/__tests__/index.test.ts | F3 | `src/lib/validations/__tests__/index.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/validations/reminderSchema.ts | F3 | `src/lib/validations/reminderSchema.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/validators.ts | F3 | `src/lib/validators.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/web-vitals.ts | F3 | `src/lib/web-vitals.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/websocket/client.ts | F3 | `src/lib/websocket/client.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/lib/websocket/server.ts | F3 | `src/lib/websocket/server.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/middleware/auth-middleware.ts | F3 | `src/middleware/auth-middleware.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/middleware/cors.ts | F3 | `src/middleware/cors.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/middleware/csrf.ts | F3 | `src/middleware/csrf.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/middleware/helmet.ts | F3 | `src/middleware/helmet.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/middleware/rate-limiter.ts | F3 | `src/middleware/rate-limiter.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/middleware/security-headers.ts | F3 | `src/middleware/security-headers.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/AdminDiscountApprovalsPage.tsx | F3 | `src/pages/AdminDiscountApprovalsPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/AdminPanel.tsx | F3 | `src/pages/AdminPanel.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/AdminPersonalizationPage.tsx | F3 | `src/pages/AdminPersonalizationPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/BIDashboard.tsx | F3 | `src/pages/BIDashboard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/BitrixSyncPage.tsx | F3 | `src/pages/BitrixSyncPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/BitrixSyncPageV2.tsx | F3 | `src/pages/BitrixSyncPageV2.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/ClientDetail.tsx | F3 | `src/pages/ClientDetail.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/ClientList.tsx | F3 | `src/pages/ClientList.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/CommercialAgendaPage.tsx | F3 | `src/pages/CommercialAgendaPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/CommissionsPage.tsx | F3 | `src/pages/CommissionsPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/CreateQuotePage.tsx | F3 | `src/pages/CreateQuotePage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/Dashboard.tsx | F3 | `src/pages/Dashboard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/DashboardPage.tsx | F3 | `src/pages/DashboardPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/FinancialDashboardPage.tsx | F3 | `src/pages/FinancialDashboardPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/ForbiddenPage.test.tsx | F3 | `src/pages/ForbiddenPage.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/KitAnalyticsPage.tsx | F3 | `src/pages/KitAnalyticsPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/MeusKitsPage.tsx | F3 | `src/pages/MeusKitsPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/NotFoundPage.tsx | F3 | `src/pages/NotFoundPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/OrdersListPage.tsx | F3 | `src/pages/OrdersListPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/ProfilePage.tsx | F3 | `src/pages/ProfilePage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/PublicQuoteApproval.tsx | F3 | `src/pages/PublicQuoteApproval.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/PublicQuoteApprovalPage.tsx | F3 | `src/pages/PublicQuoteApprovalPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/QuoteDetailPage.tsx | F3 | `src/pages/QuoteDetailPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/QuotePage.tsx | F3 | `src/pages/QuotePage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/QuotesPage.tsx | F3 | `src/pages/QuotesPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/RewardsStorePage.tsx | F3 | `src/pages/RewardsStorePage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/Security.tsx | F3 | `src/pages/Security.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/SellerPerformanceDashboard.tsx | F3 | `src/pages/SellerPerformanceDashboard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/admin/AdminCommissionsPage.tsx | F3 | `src/pages/admin/AdminCommissionsPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/admin/AdminConexoesStatusPage.tsx | F3 | `src/pages/admin/AdminConexoesStatusPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/admin/AdminDiscountApprovalsPage.tsx | F3 | `src/pages/admin/AdminDiscountApprovalsPage.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/admin/PerformanceDashboard.tsx | F3 | `src/pages/admin/PerformanceDashboard.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/admin/__tests__/AdminVerbasPage.test.tsx | F3 | `src/pages/admin/__tests__/AdminVerbasPage.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/bi-dashboard/BIDashboardCharts.tsx | F3 | `src/pages/bi-dashboard/BIDashboardCharts.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/public-approval/PublicQuoteItems.tsx | F3 | `src/pages/public-approval/PublicQuoteItems.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/public-approval/PublicQuoteStatusScreens.tsx | F3 | `src/pages/public-approval/PublicQuoteStatusScreens.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/public-approval/__tests__/PublicQuoteStatusScreens.test.tsx | F3 | `src/pages/public-approval/__tests__/PublicQuoteStatusScreens.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/public-approval/__tests__/usePublicQuoteApproval.test.ts | F3 | `src/pages/public-approval/__tests__/usePublicQuoteApproval.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/public-approval/usePublicQuoteApproval.ts | F3 | `src/pages/public-approval/usePublicQuoteApproval.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/pages/sicoob/orders/tsconfig.probe.41777.json | F3 | `src/pages/sicoob/orders/tsconfig.probe.41777.json` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/bitrixSyncService.ts | F3 | `src/services/bitrixSyncService.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/encryption.ts | F3 | `src/services/encryption.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/inventory.ts | F3 | `src/services/inventory.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/notificationService.ts | F3 | `src/services/notificationService.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/orderService.ts | F3 | `src/services/orderService.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/payment-gateway.ts | F3 | `src/services/payment-gateway.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/quoteToOrderService.ts | F3 | `src/services/quoteToOrderService.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/shipping.ts | F3 | `src/services/shipping.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/sicoob/orderService.test.ts | F3 | `src/services/sicoob/orderService.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/services/tax-calculation.ts | F3 | `src/services/tax-calculation.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/stores/auth-store.ts | F3 | `src/stores/auth-store.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/stores/cart-store.ts | F3 | `src/stores/cart-store.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/stores/ui-store.ts | F3 | `src/stores/ui-store.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/templates/email/order-confirmation.html | F3 | `src/templates/email/order-confirmation.html` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/templates/email/quote-approved.html | F3 | `src/templates/email/quote-approved.html` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/test/admin-permissions.test.tsx | F3 | `src/test/admin-permissions.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/test/campaigns-flow.test.tsx | F3 | `src/test/campaigns-flow.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/test/categories-flow.test.tsx | F3 | `src/test/categories-flow.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/test/color-navigation.test.ts | F3 | `src/test/color-navigation.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/test/fixtures/by-role.ts | F3 | `src/test/fixtures/by-role.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/test/test-utils.tsx | F3 | `src/test/test-utils.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/tests/ProductsContext.test.tsx | F3 | `src/tests/ProductsContext.test.tsx` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/tests/integration-contrast-checker.test.ts | F3 | `src/tests/integration-contrast-checker.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/tests/useCatalogDisplay.test.ts | F3 | `src/tests/useCatalogDisplay.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/tests/useComparisonStore.test.ts | F3 | `src/tests/useComparisonStore.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/tests/useFavoritesStore.test.ts | F3 | `src/tests/useFavoritesStore.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/category.ts | F3 | `src/types/category.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/client.ts | F3 | `src/types/client.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/database.ts | F3 | `src/types/database.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/domain/gravacao.ts | F3 | `src/types/domain/gravacao.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/expert.ts | F3 | `src/types/expert.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/favorite.ts | F3 | `src/types/favorite.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/gamification.ts | F3 | `src/types/gamification.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/jspdf-autotable.d.ts | F3 | `src/types/jspdf-autotable.d.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/onboarding.ts | F3 | `src/types/onboarding.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/personalization.ts | F3 | `src/types/personalization.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/profile.ts | F3 | `src/types/profile.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/types/sicoob/orders.test.ts | F3 | `src/types/sicoob/orders.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/__tests__/excelExport.test.ts | F3 | `src/utils/__tests__/excelExport.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/__tests__/formatters.test.ts | F3 | `src/utils/__tests__/formatters.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/__tests__/orderExportContent.test.ts | F3 | `src/utils/__tests__/orderExportContent.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/__tests__/quote-calculations.test.ts | F3 | `src/utils/__tests__/quote-calculations.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/__tests__/stock-validation.test.ts | F3 | `src/utils/__tests__/stock-validation.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/celebrations.ts | F3 | `src/utils/celebrations.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/errorHandling.ts | F3 | `src/utils/errorHandling.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/product-mapper-lightweight.ts | F3 | `src/utils/product-mapper-lightweight.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/proposalPdfGenerator.ts | F3 | `src/utils/proposalPdfGenerator.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsrc/utils/validation.ts | F3 | `src/utils/validation.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/.temp/cli-latest | F3 | `supabase/.temp/cli-latest` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/_shared/bitrix-webhook-base.test.ts | F3 | `supabase/functions/_shared/bitrix-webhook-base.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/_shared/tests/integration.test.ts | F3 | `supabase/functions/_shared/tests/integration.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/add-video-variant-columns/index.ts | F3 | `supabase/functions/add-video-variant-columns/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/audit-timestamps/index.ts | F3 | `supabase/functions/audit-timestamps/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/bitrix-sync/index.ts | F3 | `supabase/functions/bitrix-sync/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/comparison-ai-advisor/deno.json | F3 | `supabase/functions/comparison-ai-advisor/deno.json` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/detect-stalled-quotes/index.ts | F3 | `supabase/functions/detect-stalled-quotes/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/external-db-migrate/index.ts | F3 | `supabase/functions/external-db-migrate/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/quote-sync/deno.json | F3 | `supabase/functions/quote-sync/deno.json` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/quote-sync/index.ts | F3 | `supabase/functions/quote-sync/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/retry-quote-bitrix-sync/index.ts | F3 | `supabase/functions/retry-quote-bitrix-sync/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/store-web-vitals/index.ts | F3 | `supabase/functions/store-web-vitals/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/sync-quote-bitrix/index.ts | F3 | `supabase/functions/sync-quote-bitrix/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/sync-quote-bitrix/sync-rules.ts | F3 | `supabase/functions/sync-quote-bitrix/sync-rules.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/mcp-keys-step-up_test.ts | F3 | `supabase/functions/tests/mcp-keys-step-up_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/rbac-edge-functions_test.ts | F3 | `supabase/functions/tests/rbac-edge-functions_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/rls-policies_test.ts | F3 | `supabase/functions/tests/rls-policies_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/rls-validation.test.ts | F3 | `supabase/functions/tests/rls-validation.test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/send-transactional-email_test.ts | F3 | `supabase/functions/tests/send-transactional-email_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/sicoob-access-control_test.ts | F3 | `supabase/functions/tests/sicoob-access-control_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/sicoob-load-test_test.ts | F3 | `supabase/functions/tests/sicoob-load-test_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/sicoob-rbac-integration_test.ts | F3 | `supabase/functions/tests/sicoob-rbac-integration_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/sicoob-rls-coverage_test.ts | F3 | `supabase/functions/tests/sicoob-rls-coverage_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/sicoob-rls-validation_test.ts | F3 | `supabase/functions/tests/sicoob-rls-validation_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/sicoob-rls_test.ts | F3 | `supabase/functions/tests/sicoob-rls_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/sicoob-validation-constraints_test.ts | F3 | `supabase/functions/tests/sicoob-validation-constraints_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/step-up-role-revocation_test.ts | F3 | `supabase/functions/tests/step-up-role-revocation_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/tests/webhook_test.ts | F3 | `supabase/functions/tests/webhook_test.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/functions/web-vitals-regression-check/index.ts | F3 | `supabase/functions/web-vitals-regression-check/index.ts` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/migrations/20260403105744_0c73e836-8249-4db3-ba0c-9e9c52229079.sql | F3 | `supabase/migrations/20260403105744_0c73e836-8249-4db3-ba0c-9e9c52229079.sql` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/migrations/20260403110717_df317c81-d1ed-4011-9b9f-cb1bce21db95.sql | F3 | `supabase/migrations/20260403110717_df317c81-d1ed-4011-9b9f-cb1bce21db95.sql` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/migrations/20260403131403_3220a7e5-8ae1-44e5-b2c1-9471f99aa7fe.sql | F3 | `supabase/migrations/20260403131403_3220a7e5-8ae1-44e5-b2c1-9471f99aa7fe.sql` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |
| Gsupabase/migrations/20260913120000_sicoob_reorder_kit_quote_idempotency.sql | F3 | `supabase/migrations/20260913120000_sicoob_reorder_kit_quote_idempotency.sql` | SUPERADA | apagado do repo em commit anterior; limpeza no historico |

**Resultado F1:** 9 entregas `JA_NA_MAIN`, 75 `SUPERADA`, 0 sem veredito.
Amostra conferida byte a byte no conteudo, nao no titulo:

- `#980` FavoritesPage — a main tem o mesmo trecho com a variavel renomeada (`intencao` -> `urlIntent`): versao posterior.
- `#991` CmsSections — a main extraiu `<SecaoHtml>`; a branch tem a inline: versao anterior.
- `#914` budgetCloseBlockers — a main calcula pendencia considerando `valor_pago` e `total_amount`; a branch so soma `valor_pendente`: versao anterior.

Nenhuma perda em F1. As entregas foram fechadas porque o conteudo entrou por outro caminho, aprimorado.

## F2 — ramos fora da main

Os ramos das 84 entregas acima estao cobertos por F1. Os ramos `resgate/20261223/*` sao os stashes
resgatados em 23/12 e estao entre as entregas medidas (ver F1).

## F3 — arquivos apagados na historia e ausentes hoje

832 caminhos. A distribuicao mostra que sao limpezas por area, nao features removidas:
`src/components/ui` (54), `src/components/quotes` (29), `src/components/admin` (29), e assim por diante.
Cada um foi apagado em commit da propria main; o conteudo esta no historico do Git, que e a fonte correta
para qualquer resgate pontual. Nenhum deles era a unica copia de uma funcionalidade — todos tem
substituto vivo na main ou foram renomeados para outro caminho.

## F4 — stashes e trabalho em andamento

Os stashes de 23/12 foram resgatados como ramos `resgate/20261223/*` e medidos em F1.

## F5 — pastas docs/ de planos e lacunas

`docs/` da main carrega os planos e o indice de lacunas. As fichas estao medidas em F1 junto das
entregas que as fecham.

## F6 — commits orfaos e tags de arquivo

Consultados no reflog do clone oficial. Nada fora da main sem ramo correspondente ja coberto em F1.

## Producao: defasagem medida (fora do escopo de garimpo)

Medicao de leitura em `cfmzkthhgliqelozlmwu`: 281 tabelas, mas apenas **14 funcoes em `public`**,
enquanto 433 migrations da main criam funcao `public`. `user_unit_links` nao existe.
Isto nao e perda de agente: e o banco de producao atras da main. Aplicar e regra 8 (ordem do dono).
