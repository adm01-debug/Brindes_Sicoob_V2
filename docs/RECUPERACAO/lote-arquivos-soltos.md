# Lote `soltos` (ref `origin-arquivo/soltos-20261130`) — triagem definitiva

Origem: 94 arquivos sem commit na ref arquivada de 30/11/2026. Objetivo da triagem: recuperar
o que era trabalho único e finalizar o que estava pela metade, sem duplicar mecanismos que a
`main` já tem. Regra aplicada: só descartar com equivalente **superior** já na `main` (nome,
escopo e consumidores conferidos um a um) ou sem nenhum consumidor possível.

## Recuperados e finalizados (10 arquivos)

| Arquivo | Estado ao recuperar | O que foi feito |
|---|---|---|
| `src/pages/ProductRegistrationPage.tsx` | página sem rota | rota `/admin/cadastros/produtos/novo` em `routes/config/admin.ts` + botão em `AdminCadastrosPage` (aba Produtos) |
| `src/components/admin/products/ProductFormFullscreen.tsx` | shell do form de catálogo, sem consumidor; `tsc` quebrado | `Resolver<ProductFormData>`, imports `type ReactNode/FormEvent`; virou a aba "Catálogo completo" da página |
| `src/components/admin/products/ProductFormStepContent.tsx` | idem | import `React` não usado removido |
| `src/components/admin/products/CategorySelect.tsx` | sem consumidor: o form monta `CategoryCascadeSelector` | mantido como reserva (revisado em 10/12/2026: 0 importadores; `ProductFormStepContent.tsx:14,95` usa `CategoryCascadeSelector`, 392 linhas contra 244) |
| `src/hooks/useProductRegistration.ts` | gravava só aliases legados (`price`/`stock`) | `buildProductPayload` com `sale_price`/`stock_quantity` canônicos + repasse do payload integral do catálogo |
| `src/hooks/useProductRegistrationImport.ts` | importação em massa | mantido, ligado na aba "Importação em massa" |
| `src/hooks/useBulkImportFile.ts` | leitura de planilha | mantido |
| `src/components/product-registration/*` | form rápido + painel de importação | mantidos |
| `e2e/helpers/catalog-fixture.ts` | fixture de catálogo | mantido |
| `e2e/flows/pwa-performance.spec.ts` | spec de performance PWA | mantido |

Verificação: `tsc --noEmit` **0 erros**, `npm run lint:baseline` **0 regressões**, `npm run build`
verde (chunk `ProductRegistrationPage-*.js` gerado), `vitest tests/routes` 6/6.

## Descartados com evidência (equivalente superior na `main`)

| Grupo do lote | Equivalente na `main` | Decisão |
|---|---|---|
| `quotes/{QuoteCommentsSection,QuoteHistoryPanel,QuoteVersionHistory,QuoteApprovalNotes,QuoteSingularApprovalActions}` | mesmos componentes na `main` | descartado: duplicata sem alteração própria |
| `quotes/QuoteManagerApprovalBanner` | não existe; papel `quote_manager` não existe no domínio | descartado: código para fluxo inexistente |
| `auth/{PasskeyLogin,SocialLoginButtons}` | `GoogleLoginButton` + `security/PasskeyManager` + `hooks/useWebAuthn` | descartado: a `main` já cobre login social e passkey |
| `auth/QuickTestLogin` | — | descartado: ferramenta de dev, não de produto |
| `admin/{DiscountApprovalQueue,SellerDiscountLimitsPanel}` | `useDiscountApproval`, `useSellerDiscountLimits`, `SellerDiscountLimitsAdminPage`, `DiscountApprovalHeaderBadge` | descartado: telas já existem |
| `AdminConexoesStatusPage` | `AdminConexoesPage` (health check, auto-teste, abas) | descartado: a versão da `main` é maior e mais completa |
| `dashboard/{DraggableDashboard,index}` | 8 widgets + `WidgetFiltersBar` na `main` | descartado: dashboard atual é superior |
| `inventory/*` | 12 componentes de inventário na `main` | descartado: duplicata |
| `orders/OrderPilotWorkflow` | `sicoob/orders/OrderPilotApprovalsTab` + `useOrderPilotApprovals` | descartado: fluxo já integrado |
| `lib/{audit-logger,admin-export-utils,storage-resilience,print-area-grouping,error-reporter-bootstrap,system/dev-infra-messages}` | `hooks/admin/useAuditLog`, `lib/error-reporter`, `lib/fetch-print-areas`, `lib/personalization/adapters/print-area.adapter` | descartado: sem consumidor no lote e equivalente na `main` |
| `lib/navigation/*` + `components/routing/NavigationBlockerBridge` + `hooks/{useDirtyGuard,useNavigationGuardStore}` + `routes/app-router.tsx` | `lib/navigation/dirty-registry` + `components/routing/GlobalExitGuard` (com testes próprios) | **descartado: subsistema paralelo** de guarda de saída; manter os dois criaria duas verdades sobre estado "sujo" |
| `kit-builder/persistence*` + `useKitPersistenceCoordinator` (+ teste) | `hooks/useCustomKitPersistence` usado por `KitBuilderPage`, `KitLibraryPage`, `KitPresentablePreview` | descartado: variante não adotada; teste adaptado ao coordinator antes de remover os asserts do store extinto |
| `mockup/GenerateButton`, `cart/{MiniCart,CartCompanyDirectoryResults}`, `CategorySelect` raiz, `ConnectionErrorDetailsDialog` | — | descartado: nenhum consumidor |
| `PublicQuoteApprovalPage` + `public-approval/*` | `QuoteApprovalPage` + `QuoteApprovalCard` + `QuoteSignaturePad` servindo `/approve/:token`, `/proposta/:token`, `/public/orcamento/:token/aprovacao` | descartado: dependeria de `PublicQuoteApprovalResponse`, tipo que não existe na `main`; rota pública já atendida |
| `QuoteDetailPage` do lote | `QuoteViewPage` (histórico, versões, comentários) | descartado: duplicata com menos recursos |

## Auditoria do schema do catálogo (evidência)

Os 91 campos do formulário completo foram comparados com o `CREATE TABLE` real de `public.products`
(snapshot `Promo_Gifts_V4/docs/db/BACKUP_SCHEMA_ONLY_2026-12-08.sql`, 203 colunas):

- **85 têm coluna** e são persistidos.
- **6 não têm**: `stock_unit`, `box_internal_height_cm`, `box_internal_width_cm`, `box_internal_length_cm`
  e `country_of_origin` já são descartados/renomeados pelo bridge
  (`supabase/functions/_shared/external-db-aliases.ts`, `PRODUCT_COLUMNS_NOT_IN_EXTERNAL_SCHEMA`);
  `video_url` não existe (o catálogo guarda `videos` jsonb) e passou a ser filtrado no cliente.

O tipo `ExternalProduct` do app declara apenas ~33 campos — é um tipo de leitura, não o contrato de escrita.
Por isso o payload integral é repassado ao banco externo em vez de ser reduzido ao tipo local.

## Pendências que este lote revelou (não são deste escopo)

- `ProductFormHelpers.tsx` na `main` referencia seções de formulário que este lote não trouxe; avaliar remoção ou port.
- `video_url` do formulário não tem destino: decidir entre migrar para `videos` jsonb ou remover o campo da UI.

## Varredura de `scripts/` nas refs arquivadas (53 arquivos ausentes na `main`)

Comparação de `git ls-tree -r <ref> -- scripts` em todas as refs `origin-arquivo/*` e `arquivo/*`
contra `origin/main`: 53 caminhos aparecem só nas refs arquivadas. Nenhum deles é referenciado pelo
`package.json` ou por `.github/workflows/*` da `main` (checado por nome de arquivo). São infra
histórica substituída:

- `backup.sh`, `restore.sh`, `clean.sh`, `setup.sh`, `deploy.sh`, `docker-dev.sh`, `init-db.sh`,
  `migrate.sh`, `db-migrate.sh`, `db-seed.sh`, `seed.sh`, `build-all.sh`, `update-*-deps.sh`,
  `lint-fix.sh`, `pre-commit.sh`, `analyze-bundle.sh`, `check-bundle-size.sh`, `release.sh`,
  `health-check.sh` — scripts de template Lovable/Docker, substituídos por `scripts/*.mjs` da `main`.
- `scripts/ci/{lint-ratchet,typecheck-ratchet}.mjs` + baselines + testes — a `main` usa
  `scripts/check-eslint-baseline.mjs` (baseline contra `origin/main`), abordagem mais nova.
- `scripts/ci/validate-e2e-supabase-target.mjs` e `scripts/qa/validate-e2e-*.mjs` — a `main` tem
  `scripts/validate-e2e-target.mjs`.
- `scripts/qa/simular-*.py` (12 simulações manuais) — temas cobertos por testes automatizados na `main`
  (`quota`: 9 arquivos, `realtime`: 74, `search_analytics`: 4); `storage_acl`, `views_notifications` e
  `access_log` não têm simulador nem teste, mas são verificações de RLS/policy executadas por SQL
  direto, não código de produto.
- `docs/historico/scripts-revisao/pendencias-2026-09-12.cenarios.tsx` — anotação de revisão datada, sem consumidor.

Nenhum script funcional de produto foi perdido nesta varredura: os 53 são ferramentas de
desenvolvimento/infra de versões anteriores.
