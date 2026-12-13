# Migrations arquivadas

Arquivos aqui **nunca devem ser reaplicados**. Existem só como histórico.

## `2025/` — cluster `20250103_*` (19 arquivos)

Schema legado de gamificação/catálogo local (`products`, `categories`, `companies`,
`roles`, gamificação), de antes da migração do catálogo para o serviço externo
(`doufsxqlfjyuvxuezpln`). Confirmado em 16/09/2026, via consulta direta ao banco
de produção, que **nenhuma** dessas tabelas existe hoje (`products`, `categories`,
`companies`, `roles`, `gamification_points`, `badges`, `achievements` = 0
resultados em `information_schema.tables`). Rotulado `superada` — consistente
com o achado original da auditoria de 15/09/2026 (PR #8), que já apontava
`src/hooks/useProducts.ts` e `src/utils/price-freshness.ts` como evidência de
que produtos vêm do catálogo externo, não deste schema.

## Duplicata de versão — `20261201210000` (1 arquivo, em `2026-12/`)

Dois agentes fecharam o mesmo achado (ACL de `public.get_industry_top_products`
reaberta pelo `DROP` + `CREATE` de `20261130120000_adm40_industry_trend_window.sql`)
com a **mesma versão** e nomes quase iguais. A que está no ledger de produção
(`cfmzkthhgliqelozlmwu`, `supabase_migrations.schema_migrations`, statements com
3895 caracteres) é `revogar_public_do_get_industry_top_products`; ela permanece em
`supabase/migrations` e é a única na `TARGETS` de `scripts/db/apply-sicoob-migrations.mjs`.

A duplicata `revogar_public_get_industry_top_products` nunca foi aplicada, não
está em `TARGETS` nem em `migrations_manifest.json`, e tem efeito idêntico
(REVOKE PUBLIC/anon + GRANT authenticated/service_role). Fica aqui só como
histórico: com duas versões ativas, `supabase db push` e o gate
`check-migration-ledger-drift` acusam `versao_ativa_duplicada`.

## Escopo desta classificação (honestidade sobre o que falta)

Esta arquivagem resolve apenas o cluster `20250103_*` (19 de ~503 arquivos em
`supabase/migrations`). Os clusters `20251227_*` e `20251228_*` (23 arquivos)
foram investigados à parte: 21 deles criam tabelas que **não existem** no banco
(`nunca-aplicada` — permanecem em `supabase/migrations`, apenas tiveram o
prefixo de versão desambiguado, ver Etapa 10) e 2 (`quote_comments`,
`scheduled_reports`) criam tabelas que **existem** (`aplicada`).

Os **demais ~461 arquivos** de `supabase/migrations` (fora do escopo Sicoob já
tratado nas Etapas 18/28-31/40-45) **não foram classificados individualmente**
nesta sessão — não há evidência de que sejam superados, apenas não foram
auditados. Etapa 9 do plano permanece parcial por esse motivo.

## `2026-12/` — lote curado em 12/12/2026 (14 arquivos `202612*`)

Reedições de migrations cujo efeito **já está em produção** por outro
timestamp, mas que nunca foram escrituradas no ledger
(`supabase_migrations.schema_migrations`): o drift medido em 12/12/2026 era de
14 versões `local_sem_ledger` neste intervalo, todas com pendência. Nenhuma
delas é reedição literal de um arquivo já aplicado (a comparação normalizada
contra as 261 versões do ledger não encontrou arquivo idêntico), o que mostra
que o efeito entrou por outro timestamp, não por cópia.

Prova ao vivo em produção, objeto a objeto (12/12/2026):

| Versão | Evidência no banco |
|---|---|
| `20261202160000` | `pa_budget_adjustments` existe; `salvar_verba_pa` existe |
| `20261202170000` | `sicoob_actor_can_approve` existe |
| `20261203020000` | `monthly_health_reports` existe; cron `sicoob-monthly-health-report` ativo |
| `20261204231000` | `dispatch_seasonal_peak_reminders` e `get_client_seasonality_para_lembrete` existem; cron `sicoob-seasonal-peak-reminders` ativo |
| `20261206050000` | `process_export_queue_v3()` existe com `EXECUTE` revogado de `anon` e `authenticated` |
| `20261207000000` | `apply_optimization_action` e `enqueue_optimization` existem |
| `20261207140000` | `scheduled_notifications` existe; `claim_scheduled_notification`/`finish_scheduled_notification` existem; cron `scheduled-reports-worker` ativo |
| `20261207190000` | `snapshot_hardening_status`, `check_hardening_status` e `notify_hardening_regression` existem |
| `20261207230000` | `confirm_sicoob_order`, `escalate_sicoob_order_above_board_ceiling` e `sicoob_order_exceeds_board_ceiling` existem e citam `board_ceiling` |
| `20261207270000` | `dispatch_sicoob_quote_consolidation` existe; coluna `consolidation_id` em `sicoob_orders` |
| `20261207290000` | `validate_quote_real_discount` existe; conteúdo contido em `20261207430000` |
| `20261207350000` | reedição sem wrapper transacional de `20261207000000`; funções presentes |
| `20261209200000` | `reconciliar_estrutura_legada` existe |
| `20261209210000` | reedição sem `DROP POLICY` de `20261209200000`; função presente |

Reaplicar qualquer um seria risco de regressão (o `DROP`/`CREATE` de
`reconciliar_estrutura_legada` e o `CREATE OR REPLACE` das funções de alçada
sobrescreveriam o estado atual). Ficam aqui como histórico; o veredito está em
`SUPERADAS_CURADAS` (`scripts/db/classify-migrations-manifest.mjs`).

Com este lote, as pendências do drift caem de 490 para 476 e as versões
`local_sem_ledger` do intervalo `202612*` deixam de existir — resta só
`20261212240000` (PLB-43), que está em PR e ainda não foi aplicada.
