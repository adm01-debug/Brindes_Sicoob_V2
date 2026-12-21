# ADR-0011 — CRM nativo substitui o Bitrix24

- **Status:** Aceito
- **Data:** 2026-12-21
- **Contexto do negócio:** o Bitrix24 saía do ecossistema (diretriz do dono, 2026-12-03). Nenhuma
  funcionalidade do sistema podia depender dele, e nenhuma dependência podia ser desligada antes de o
  substituto existir, estar testado e os dados terem sido conferidos.

## Contexto

O Bitrix era o CRM do sistema antigo. No Brindes Sicoob ele sobrevivia em um único fluxo vivo — o botão
"Enviar ao cliente" do orçamento (`src/pages/quote-view/QuoteBitrixSync.ts`, nome legado de
`sendQuoteToClient`) — mais uma integração de sync de orçamento via n8n
(`supabase/functions/sync-quote-bitrix/`) e um cache de clientes/deals sem chamador
(`bitrix-sync`, `quote-sync`, `retry-quote-bitrix-sync` + tabelas `bitrix_clients`, `bitrix_deals`,
`bitrix_sync_logs`).

Medições em produção (21/12/2026):

- `bitrix_clients` = 0 linhas, `bitrix_deals` = 0 linhas, `bitrix_sync_logs` = 0 linhas, `quotes` = 0 linhas;
- `seller_bitrix_map` = 7 vínculos vendedor ↔ CRM (esse dado **é** real e precisava ser preservado).

Ou seja: não havia dado de negócio no Bitrix a migrar, mas havia um vínculo de responsável por vendedor
que, se perdido, faria todo orçamento entrar no CRM sem dono.

## Decisão

O CRM passa a ser **nativo no próprio Supabase** (`cfmzkthhgliqelozlmwu`):

| Antes (Bitrix) | Depois (nativo) |
|---|---|
| `bitrix_clients` | `crm_companies` (já existia: empresa/contato são do Singu V2, espelhados) |
| `bitrix_deals` | `crm_deals` — `quote_id` (UNIQUE), `title`, `company_id`/`company_name`, `value`, `currency`, `stage` (`novo` … `perdido`), `seller_email`/`seller_user_id`/`seller_color`, `products`, `freight`, `discount_percent` |
| `seller_bitrix_map` | `seller_crm_map` (mesma tabela renomeada: `ALTER TABLE ... RENAME`, os 7 vínculos preservados byte a byte; `bitrix_seller_id` → `legacy_bitrix_seller_id`; nova coluna `user_id` resolvida por e-mail em `auth.users`) |
| `sync-quote-bitrix` (edge) | RPC `public.sync_quote_to_crm(p_quote_id uuid)` — `SECURITY DEFINER`, cria ou atualiza o deal (idempotente por `quote_id`) e grava a trilha em `quote_history` (`crm_sync_success`, `channel` `crm_nativo`), devolvendo `{deal_id, created}` |
| `bitrix-sync` (edge) | removido: não tinha chamador |
| `quote-sync` / `retry-quote-bitrix-sync` | removidos: cadeia exclusiva do Bitrix/n8n |
| crons `sicoob-bitrix-sync-full` e `sicoob-quote-bitrix-retry` | desagendados na mesma migration |
| aba "Bitrix24" em `/admin/conexoes` | aba "CRM": deals + vínculo de vendedores (`CrmTab`, `CrmDealsPanel`, `CrmDealDialog`, `SellerCrmMapPanel`) |
| badge/serviço de sync | `src/components/quotes/QuoteCrmBadge.tsx`, `src/services/quoteCrmSync.ts` → `sync_quote_to_crm` |

## Regras que o substituto mantém

1. O envio do orçamento ao cliente continua sendo o gatilho; a diferença é que o destino do registro de
   CRM é a RPC nativa, não o webhook do n8n.
2. O vínculo vendedor ↔ CRM (`seller_crm_map`, com `user_id` resolvido) é a fonte do responsável do deal.
   Vendedor sem vínculo não gera deal órfão: a RPC falha de forma explícita, como fazia o edge anterior
   com `seller_not_found_in_map`.
3. O deal referencia o orçamento por `quote_id` (unique): reenviar atualiza, não duplica.
4. Nenhuma regra central (salvar, aprovar, converter, verba) passa pelo CRM — o CRM é registro
   secundário, como era o Bitrix.

## Consequências

- **Positivas:** zero dependência externa, zero secret (`BITRIX24_WEBHOOK_URL`, `BITRIX24_DOMAIN`,
  `BITRIX24_USER_ID`, `BITRIX24_TOKEN`, `N8N_QUOTE_WEBHOOK_URL`, `SALESPRO_WEBHOOK_URL`,
  `QUOTE_SYNC_API_KEY` saíram do código e do inventário `docs/secrets.md`), RLS e auditoria no mesmo banco,
  um lugar só para consultar deal.
- **Negativas / dívidas aceitas:** o Bitrix tinha automações prontas (funil kanban, e-mail, campos
  calculados); o equivalente nativo é o mínimo necessário para o fluxo do orçamento. Automação de funil
  no CRM nativo é evolução futura, não requisito herdado.
- **Colunas legadas mantidas de propósito:** `quotes.synced_to_bitrix`, `synced_at`, `bitrix_deal_id`,
  `bitrix_quote_id`, `bitrix_sync_status`, `bitrix_sync_attempts`, `bitrix_sync_last_error`,
  `bitrix_sync_next_retry_at`. O guard `aaa_guard_quote_governance_write` as lê e o painel de histórico
  do orçamento as renderiza; removê-las exige reescrever o guard em PR própria (etapa 2).
- **Chaves de catálogo preservadas:** `product_variants.bitrix_product_id` e o `bitrix_id` do catálogo
  externo Promobrind são chaves do catálogo de produtos, não do CRM — não foram tocadas.

## Rollback

A migration tem o bloco `down` comentado no fim do arquivo: recria `bitrix_clients`/`bitrix_deals`/
`bitrix_sync_logs` e as funções do Bitrix (`record_quote_bitrix_sync`, `record_quote_bitrix_sync_failure`,
`list_quotes_due_for_bitrix_retry`, `dispatch_bitrix_sync_full`, `dispatch_quote_bitrix_retry`) e devolve
`seller_crm_map` a `seller_bitrix_map`. Como as três tabelas tinham 0 linhas, o rollback devolve estrutura,
não dados; os 7 vínculos voltam intactos porque estão na própria tabela renomeada.

## Referências

- Migration: `supabase/migrations/20261221120000_plc42_crm_nativo_substitui_bitrix24.sql`
- Plano de desligamento original: `docs/audits/AUDITORIA_10_10_2026-11-28.md` §8
- Pendência fechada: `docs/pendencias/EDG-12-sync-quote-bitrix-fluxo-ativo-por-m-incompleto.md`
