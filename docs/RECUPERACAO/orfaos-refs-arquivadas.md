# Triação dos órfãos das refs arquivadas (snapshots, vigia, bundles, clones)

Auditoria de tudo que aparece nas refs `origin-arquivo/*` e não existe na `main`.
Comparação feita com `git ls-tree -r` ref a ref contra `git ls-tree -r origin/main`
(`origin/main` = `3081620b1`).

## Volume

| Raiz de ref | refs | arquivos distintos | órfãos |
|---|---|---|---|
| `soltos-20261130` | 416 | 94 | 10 recuperados + 84 justificados (doc `lote-arquivos-soltos.md`) |
| `vigia` | 68 | 5.333 | 108 |
| `copilot-20261129` | 51 | 4.399 | 107 |
| `bundles` | 47 | 5.549 | 108 |
| `clones-20261129` | 20 | 4.302 | 80 |
| `snapshot-20261108` | 8 | 4.195 | 143 |

União única após deduplicação: **178 caminhos**.

## Recuperado e ligado

| Arquivo | Linhas | Situação anterior | O que foi feito |
|---|---|---|---|
| `src/pages/admin/AdminProductFormPage.tsx` | 418 | escrita por outro agente, **sem rota e sem consumidor** | ligada em `/admin/cadastros/produtos/:id`, com botão **Editar** em `ProductsManager`, entrada RBAC `AdminRoute`+AAL2 e `docs/ROUTES.md` regenerado (PR #792) |

## Descartados com evidência

### Ruído de ferramenta e segredo (60 arquivos)

- `.husky/_/*` (17) — hooks instalados pelo husky; arquivos gerados na instalação local.
- `graphify-out/*` (18) + `graphify-out/historico/2026-09-11/*` — saída do gerador de grafo.
- `supabase/.temp/cli-latest`, `supabase/.temp/linked-project.json` — cache do CLI do Supabase.
- `.impeccable/hook.cache.json` — cache de hook.
- `.env.production` — arquivo de ambiente com segredo; **nunca** entra em commit (regra de segurança).
- `deno.lock` — lock do runtime Deno na raiz, não usado pela `main` (as funções usam `supabase/functions`).
- `sicoob_rls_validation.sql` — consulta manual de validação de RLS, sem runner.

### Relatórios de auditoria antigos (20 arquivos)

`AUDITORIA.md`, `PLANO_100.md`, `public/AUDIT_ENTERPRISE_FINAL.md`,
`public/reports/AUDIT_REPORT_*.md` (15), `reports/AUDIT_REPORT_*.md` (2),
`docs/execucao/progresso-plano-2026-10-31.md`, `"graphify-out/memory/query_*.md"` (2).

A `main` guarda a versão final desses mesmos relatórios em
`docs/execucao/evidencias/audit-reports/*.pdf` (13 PDFs). Os `.md` são as cópias de trabalho
que geraram aqueles PDFs.

### Migrations — 38 de 2025 e 8 de 2026 (todas absorvidas)

Migrations `20250103_*` (18), `20251227_*` (8), `20251228_*` (11) são do bootstrap de
dezembro/2025. A `main` tem 700 migrations desde `000_notification_functions_replay_guard.sql`
até a série Sicoob; os mesmos assuntos aparecem com nomes atuais
(`rate_limits` em 8 migrations, `scheduled_reports` em 9, `quote_comments` em 10,
`product_price_history` em 6, `push_subscriptions` em 4).

Migrations de 2026 ausentes na `main`, verificadas uma a uma:

| Órfã | Destino |
|---|---|
| `20261117090000_harden_storage_and_public_favorites_acl` | `20261118130000_...` (mesmo assunto) |
| `20261117090100_enable_scoped_business_realtime` | idem |
| `20261117090200_restore_view_invoker_and_notification_scope` | idem |
| `20261117090300_harden_access_blocked_log_and_marketing_view_acl` | `20261118130300_...` |
| `20261117091000_pin_custom_kit_atomically` | `20261118130400_...` |
| `20260929134200_drop_allow_all_permissive_policies` | `20261118130500_block_permissive_allow_all_policies` |
| `20261117164000_add_connections_hub_operational_evidence` | `20261118130000_...` |
| `20260915160000_sicoob_reconciliation_baseline` | baseline aditivo (`IF NOT EXISTS`); `singular_id`, `carteira_id`, `get_user_pa_id`, `get_user_singular_id`, `order_consolidations` **já existem** na `main` desde `20260503000000_sicoob_rbac_infrastructure` |

### Componentes React sem consumidor (25)

Já detalhados em `lote-arquivos-soltos.md`. Os que aparecem só nas refs de snapshot:

| Arquivo | Equivalente na `main` |
|---|---|
| `src/components/orders/InvoicePaymentPanel.tsx` | `src/components/sicoob/orders/OrderInvoicesTab.tsx` + `OrderPaymentsTab.tsx` + `OrderPaymentReceiptsCard.tsx` (com hooks `useOrderInvoices`/`useOrderPayments`) — o órfão lê `(order as any).invoice_number`, o que a `main` já modela em tabela própria |
| `src/components/intelligence/TopCategoriesCard.tsx` | `src/pages/trends/TrendsCharts.tsx` + `TrendsKpiCards.tsx` já mostram trending score por produto/categoria, sobre `src/lib/trending-score` |
| `src/hooks/useSupplierTrust.ts` | **incompatível**: importa `getMockSupplierTrust` de `SocialProof`, que a `main` **removeu de propósito** (`ProductDetailHeroSections.tsx:34-36` documenta que selo de fornecedor sem homologação/avaliação não aparece). O prazo real (`lead_time_days`) já chega por `DynamicTrustBadges` |
| `src/utils/quotePdfUtils.ts` | `src/components/pdf/ProposalHtmlTemplate.tsx` + `proposalPdfReactGenerator` + `useQuoteViewData.handleDownloadPDF` — proposta completa contra a "ORDEM DE COMPRA" em jsPDF do órfão |
| `src/services/encryption.ts` | AES-GCM/PBKDF2 no cliente, **sem nenhum importador** em nenhuma ref; PII é protegida por RLS e chaves server-side |
| `src/utils/formatters.ts`, `src/utils/quote-data-mapper.ts`, `src/types/jspdf-autotable.d.ts`, `src/lib/kit-builder/mock-data.ts`, `src/lib/navigation/filter-dev-only-items.ts` (+ teste), `src/components/admin/DiscountApprovalQueue.tsx`, `SellerDiscountLimitsPanel.tsx`, `ConnectionErrorDetailsDialog.tsx`, `auth/{PasskeyLogin,QuickTestLogin,SocialLoginButtons}.tsx`, `cart/MiniCart.tsx`, `dashboard/{DraggableDashboard,index}.ts`, `inventory/{StockBadge,StockCategoryTreeSelect}.tsx`, `mockup/GenerateButton.tsx`, `quotes/{QuoteCommentsThread,QuoteHistoryTimeline,QuoteManagerApprovalBanner,QuoteVersionsList}.tsx`, `orders/OrderPilotWorkflow.tsx`, `lib/{admin-export-utils,audit-logger,print-area-grouping,storage-resilience,system/dev-infra-messages}` | sem consumidor; equivalentes superiores já mapeados em `lote-arquivos-soltos.md` |

### Testes E2E da arquitetura antiga (24)

`tests/e2e/{admin-module,analytics-bi,auth-flow,cross-cutting-regression,kit-builder-flow,navigation-layout,performance,phase1-foundation-types,phase2-filters-catalog,phase3-detail-experience,phase4-admin-grid,phase5-propagation,products-catalog,profile-user,quotes-flow,rbac-dev-technical-routes,seller-carts,tools-simulator,...}` — suíte de Vitest-E2E substituída por Playwright: a `main` tem `e2e/*.spec.ts` + `e2e/routes/**` cobrindo as mesmas rotas.

### Outros sem consumidor (7)

`scripts/ci/validate-e2e-supabase-target.mjs`, `docs/historico/scripts-revisao/pendencias-2026-09-12.cenarios.tsx`,
`tests/scenarios/e2e-supabase-target.mjs`, `tests/{hooks,lib,components,public-approval}/*` da suíte antiga,
`.github/pull_request_template.md` (a `main` tem o seu em `.github/`),
`.github/workflows/verify-supabase-management-token.yml` (workflow de verificação de token; a `main`
usa `verify-supabase-management-token` via contrato versionado, sem workflow dedicado),
`supabase/functions/_shared/tests/integration.test.ts` + `supabase/functions/tests/webhook_test.ts`
(suíte Deno antiga; a `main` tem `Deno` contracts no CI).

## Conclusão

Dos 178 caminhos órfãos das refs de snapshot/vigia/bundles/clones, **1 era trabalho de produto
realmente perdido** (a página de edição de produto, recuperada nesta PR) e **177 são ruído de
ferramenta, relatório antigo, migration absorvida, teste de arquitetura substituída ou componente com
equivalente superior na `main`**. Nenhuma funcionalidade do sistema depende deles.
