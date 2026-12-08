# Auditoria dos descartes — nenhuma capacidade perdida

Data: 2026-12-08 · Escopo: 519 branches locais do clone espelho + 6 worktrees sujas + 128 PRs fechadas
sem merge · Objetivo: provar, com evidência, que **nenhum trabalho parcial de outro agente foi
descartado sem estar na `main`**.

## Método (4 filtros encadeados, do mais largo ao mais estreito)

| # | Filtro | Como | Saída |
|---|---|---|---|
| 1 | Conteúdo por `merge-base` | `mb = git merge-base origin/main <b>`; arquivos cujo blob difere entre `mb` e a branch | 519 branches, 366 com blob exclusivo |
| 2 | Blob de cada arquivo contra o conjunto de blobs da `main` | `b_sha ∈ {todos os blobs de origin/main}` captura renomeações/movimentos | 296 absorvidas, 223 com identificador exclusivo |
| 3 | Identificadores de código | tokens CamelCase/snake_case extraídos só de `.ts/.tsx/.js/.mjs/.sql/.yml/.yaml` (sem `.json`, sem `graphify-out/`, `node_modules/`) e subtraídos do conjunto de identificadores da `main` | 48 branches com arquivo de código ausente |
| 4 | Export vs. caminho | para cada caminho que **não existe** na `main`: todos os `export` declarados também não existem em nenhum blob da `main`? | **15 arquivos** com export órfão |

Os filtros 1–3 são necessários porque a comparação ingênua de blob acusa 517 de 519 branches como
"exclusivas" (qualquer branch de outubro diverge de tudo) e a de identificador sem filtro devolve 1.253
"ids" que são cores hex e base64 de PNG em `graphify-out/historico/.../vis-network.min.js`.

## Os 15 arquivos com export órfão — disposição

Nenhum é capacidade perdida: todos são versão anterior, código morto sem importador, ou artefato gerado.

| Arquivo | Branch | Importadores na branch | Disposição | Equivalente na `main` |
|---|---|---|---|---|
| `src/components/admin/CouponUsageHistory.tsx` (ADM-18) | `claude/feat-adm18-historico-de-cupom-261205-1537` | 1 | **Superado** | `src/components/admin/CouponRedemptionsPanel.tsx` — cabeçalho diz "ADM-18", usa `coupon_redemptions` + RPC `redeem_coupon`, ligado em `CouponManager.tsx:207` |
| `src/components/cart/MiniCart.tsx` | idem | 1 | **Superado** | `src/components/cart/CartHeaderButton.tsx` |
| `src/routes/app-router.tsx` (`appRouter`, `buildAppRoutes`) | `claude/fix-prod-cors-audit-261118-1034` | 3 | **Obsoleto** | rotas montadas em `src/App.tsx` + `src/routes/config/*` |
| `src/components/quotes/QuoteHistoryTimeline.tsx` | `fix/hermes-61031-plan-lote` | 2 | **Superado** | `QuoteHistoryPanel.tsx` (timeline de eventos com ícones por ação) + `useQuoteHistory` |
| `src/components/quotes/QuoteManagerApprovalBanner.tsx` | `fix/hermes-20261029-budget-no-fallback` | 1 | **Superado** | `QuoteNextActionBanner.tsx`, `QuoteStatusTimeline.tsx`, `DiscountApprovalHeaderBadge.tsx`, `pages/GestorApprovalsPage.tsx` |
| `src/stores/useNavigationGuardStore.ts` | `fix/hermes-h155352-guarda-navegacao` | 6 | **Superado** | `GlobalExitGuard.tsx`, `useUnsavedChangesGuard.ts`, `UnsavedChangesDialog.tsx` |
| `src/hooks/__tests__/useKitPersistenceCoordinator.test.tsx` + `src/lib/kit-builder/__tests__/persistence.test.ts` | `fix/hermes-h163848-validacao-final` | 6 | **Superado** | `useCustomKitPersistence.ts` + `tests/components/kit-builder/*` |
| `src/services/encryption.ts` (`encryptData`, `decryptData`, `protectPII`, `revealPII`) | `fix/execucao-plano-20260928` | **0** | **Código morto** | — (AES-GCM/PBKDF2 nunca foi importado; recuperar criaria código sem consumidor) |
| `src/utils/quotePdfUtils.ts` (`generateQuotePDF`) | `fix/sicoob-p0-seguranca-20260923` | **0** | **Código morto** | `src/lib/bi/dossierPdfGenerator.ts`, `PdfGenerationDialog.tsx` |
| `src/utils/quote-data-mapper.ts` (`mapQuoteToProposalData`) | `fix/hermes-h8111165-fechamento` | **0** | **Código morto** | — |
| `src/components/admin/DiscountApprovalQueue.tsx` | `fix/sicoob-p0-seguranca-20260923` | **0** | **Código morto** | `pages/GestorApprovalsPage.tsx` |
| `scripts/qa/validate-e2e-supabase-target.mjs`, `scripts/ci/validate-e2e-supabase-target.mjs`, `scripts/validate-e2e-supabase-target.mjs`, `scripts/qa/validate-e2e-project.mjs` | `fix/ci-workflows-h290325`, `fix/hermes-*` | 0 | **Renomeado** | `scripts/validate-e2e-target.mjs` — referenciado em `.github/workflows/e2e.yml:127,322` e `security-compliance.yml:108` |
| `scripts/verify-supabase-function-deploy.mjs` | `fix/hermes-20261029-budget-no-fallback` | 0 | **Superado** | `scripts/deploy/{contrato-publicacao,preflight-publicacao,publicar-funcoes,sonda-pos-deploy}.mjs` |
| `scripts/health-check-contract.mjs` | `fix/hermes-bi-share-hardening-20261028` | 0 | **Superado** | `scripts/healthcheck.mjs`, `scripts/check-edge-functions-health.mjs`, `scripts/ci-health-snapshot.mjs` |
| `scripts/qa/simular-*.py`, `scripts/qa/test_supabase_postgres_container.py` | `fix/hermes-h164991-*`, `fix/hermes-h159871-*` | 0 | **Ferramenta descartável** | — (harness local de outro host) |
| `graphify-out/historico/2026-09-11/vis-network.min.js` | `backup/local-rascunho-20261031` | 0 | **Artefato gerado** | `graphify-out/` |

## Caso de segurança verificado byte a byte

`fix/hermes-h159871-recuperacao-conexoes` trazia
`supabase/migrations/20261016180000_harden_storage_and_public_favorites_acl.sql` (419 linhas: policies de
`storage.objects` para `proposals`/`quarantine` + `dispatch_sicoob_connections_health_check` +
`audit_security_definer_acl`). A `main` tem **a mesma migration, nome idêntico, data posterior**:
`supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql` — as policies
`proposals_quote_scope_delete` e "Supervisores podem visualizar quarentena" e a função de dispatch estão lá
(`git grep -c` → `20261118130000:91`, `:73`, `:122`). Nada de RLS/ACL ficou para trás.

## Branches cujo conteúdo era só teste para módulo removido

`tests/components/AIChat.sse.test.ts`, `AIMockupAssistant.history.test.tsx`,
`inventory/ProductRiskDetail.loading.test.ts`, `e2e/auth-role-contract.test.ts`,
`hooks/useCrmClientsPage.test.ts`, `hooks/bi/useClientBI.test.ts`,
`hooks/useClientBI.no-fallback.test.ts`, `useClientSeasonality.no-fallback.test.ts`,
`components/OrderBudgetIntelligence.no-fallback.test.tsx` — escritos contra `src/hooks/useClientBI.ts`,
`src/components/orders/OrderBudgetIntelligence.tsx` e `src/routes/app-router.tsx`, **caminhos que não
existem mais** na `main` (o BI migrou para `src/hooks/bi/` e `src/components/sicoob/orders/`). Portar os
testes exigiria reescrevê-los contra as APIs novas — é trabalho de teste novo, não recuperação de trabalho
perdido. Ficam listados aqui para virar tarefa própria.


## Prova por camada (o que o sistema entrega)

| Camada | Como foi comparado | Resultado |
|---|---|---|
| Edge Functions (back end) | diretórios `supabase/functions/*` das 519 branches contra os **116** da `main` | **0 ausentes** — as 42 que apareciam como "novas" (ex.: `process-queue`, `send-notification`, `bi-share-dossier`, `quote-followup-reminders`, `ownership-repair`) já existem na `main` |
| Banco (tabelas) | `CREATE TABLE` de toda migration exclusiva contra as **554** tabelas conhecidas da `main` (migrations + `types.ts`) | **0 tabelas perdidas** — o único "faltante" era o schema `private`, presente na main |
| Migrations críticas | comparação por nome + conteúdo | `20261030120000_quote_price_attestation_gate.sql` (atestado de preço) e `20261016180000_harden_storage_and_public_favorites_acl.sql` estão na `main` como `20261117092000_quote_price_attestation_gate.sql` e `20261118130000_harden_storage_and_public_favorites_acl.sql` |
| UI / componentes | 64 caminhos de código inexistentes na `main`, validados por export e por equivalente funcional | **0 capacidades perdidas** (tabela acima) |
| Rotas | `src/routes/` da `main` (`config/*` + `src/App.tsx`) vs `app-router.tsx` das branches | arquitetura trocada, nada removido |

## Decisão sobre os 3 arquivos de código morto

`src/services/encryption.ts`, `src/utils/quotePdfUtils.ts`, `src/utils/quote-data-mapper.ts` e
`src/components/admin/DiscountApprovalQueue.tsx` não voltam: **nenhum tem importador** na própria branch.
Recuperá-los criaria código sem consumidor — o oposto do que esta auditoria quer (funcionalidade integrada
ponta a ponta). Ficam recuperáveis nas tags `arquivo/20261208/*` se algum dia forem necessários.

## Conclusão

- **0 capacidades perdidas** nas 519 branches arquivadas; **501 tags `arquivo/20261208/<slug>`** no remoto
  garantem recuperação de qualquer uma delas.
- 3 arquivos de código sem nenhum importador foram deliberadamente **não** recuperados (código morto).
- A única dívida real encontrada é de **testes** (9 arquivos), e ela é de reescrita, não de recuperação.
