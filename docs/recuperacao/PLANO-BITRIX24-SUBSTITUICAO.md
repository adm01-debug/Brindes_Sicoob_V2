# Substituição do Bitrix24 — plano de execução

Estado medido em 2026-12-22 (branch `main` pós-PLC-42). Este documento é a fonte de verdade do
plano; a execução segue as fases abaixo, sem construir nada novo que dependa do Bitrix24.

## 1. Mapa das dependências restantes

| Camada | Arquivo(s) | Situação |
|---|---|---|
| Edge functions | `supabase/functions/**` | **Limpo** — nenhuma referência a `bitrix` (verificado por grep). |
| Front — exibição | `src/components/quotes/QuoteCrmBadge.tsx` | Ainda lê `synced_to_bitrix`/`bitrix_quote_id` de `quotes`; preferem `crmDealId`. Sai com a PLC-43 (PR #1151). |
| Front — tipos de domínio | `src/types/quote.ts`, `src/hooks/quotes/quoteTypes.ts` | Colunas legadas `bitrix_deal_id`/`bitrix_quote_id`/`synced_to_bitrix`; removidas pela PLC-43 (PR #1151, branch `copilot/fix-guard-bitrix-colunas-261221-1900`, ponta `e7f932a3f`). |
| Front — tipos do CRM | `src/types/crm.ts`, `src/hooks/useCrmCompanies.ts` | `bitrix_company_id`/`bitrix_contact_id`/`bitrix_created_at`/`bitrix_updated_at`, `LegacyClientFormat`/`toLegacyClient` e os hooks `useCrmCompaniesLegacy`/`useCrmCompanyLegacy` — **removidos nesta entrega** (zero consumidores em `src`, `tests` e `e2e`). |
| Front — histórico | `src/hooks/useSellerCrmMap.ts` | Lê `legacy_bitrix_seller_id` de `seller_crm_map`; é histórico da migração, não integração. Mantido. |
| Front — comentários | `src/lib/crm-db.ts`, `src/services/crmDealsService.ts`, `src/services/quoteCrmSync.ts`, `src/pages/quote-view/QuoteBitrixSync.ts`, `src/pages/quote-view/useQuoteViewData.ts` | Só documentação de que o Bitrix foi substituído. Mantido. |
| Front — tipos gerados | `src/integrations/supabase/types.ts` | Gerado do banco; some ao regenerar depois da PLC-43. |
| Banco | `quotes.bitrix_*`, `quotes.synced_to_bitrix` | Removidas pela PLC-43 (PR #1151). |
| Banco — histórico | `public._backup_bitrix_clients_20261221`, `_backup_bitrix_deals_20261221`, `_backup_bitrix_sync_logs_20261221` | Backups congelados da migração PLC-42. A PR #1157 aplica deny-all para o gate de RLS; a queda de fato é a fase F4. |
| Banco — migrations antigas | 26 migrations em `origin/main` mencionam `bitrix` | Todas anteriores à PLC-42 e inertes; ficam como histórico. |
| Catálogo externo | `src/lib/external-db/types.ts` (`bitrix_product_id`, `bitrix_id`), consumido por `useExternalCategoriesQuery`, `useExternalVariantStock`, `useCategoriesTree`, `useGenericFuzzySearch`, `useQuoteBuilderState` | **Não é integração Bitrix** — são nomes de coluna do catálogo Promo Gifts, externo. Não mexer. |
| CI | `tests/scripts/verify-supabase-functions-published.test.ts`, `tests/lib/crm-sync-queue.test.ts` | Citam `sync-quote-bitrix` para garantir que a edge **não** seja republicada / que a fila use a edge nativa. Mantidos. |

## 2. Substituto já em produção (PLC-42)

- Tabelas `crm_deals`, `crm_companies`, `seller_crm_map`; RPC `sync_quote_to_crm`.
- Fila de reenvio do cliente: `src/lib/crmSyncQueue.ts` + `useCrmSyncRetryQueue` (VAR-158).
- Diretório de empresas via `crm-db-bridge` sobre o schema do Singu; fallback local (VAR-159).
- Edges `sync-quote-bitrix` e workflows n8n homônimos: desativados na PLC-42, não reintroduzidos.

## 3. Fases de execução

| Fase | Conteúdo | Bloqueio |
|---|---|---|
| F0 | Remover o adaptador legado do front (`LegacyClientFormat`, `toLegacyClient`, `useCrmCompaniesLegacy`, `useCrmCompanyLegacy`, campos `bitrix_*` de `CrmCompany`/`CrmContact`). | **Concluída** — typecheck 0 erros, lint 0 erros, 18 testes passando. |
| F1 | Merge da PLC-43 (PR #1151) — remove `bitrix_*` de `quotes` e o `QuoteCrmBadge`. | Regra 8: dono libera; apply da migration pelo workflow `Aplicar migrations Sicoob` (`.github/workflows/apply-sicoob-migrations.yml`). |
| F2 | Regenerar `src/integrations/supabase/types.ts` (sem `bitrix_*`, `synced_to_bitrix`, `legacy_bitrix_seller_id`). | Depende de F1 aplicada. |
| F3 | Apagar os três backups `_backup_bitrix_*_20261221` depois de conferência de contagem/amostragem; remover a allowlist de RLS. | Precisa de autorização explícita (deleção de dado). |
| F4 | Atualizar a documentação de arquitetura/integrações marcando o Bitrix24 como descontinuado. | Depende de F0–F3. |

## 4. Regras

- Nenhuma funcionalidade nova depende do Bitrix24.
- Nada é removido antes do substituto estar aplicado e conferido.
- `src/lib/external-db/types.ts` fica como está: os campos `bitrix_*` ali são do catálogo externo, não do CRM.
- `seller_crm_map.legacy_bitrix_seller_id` fica como está: é rastro histórico da migração de vendedores.
