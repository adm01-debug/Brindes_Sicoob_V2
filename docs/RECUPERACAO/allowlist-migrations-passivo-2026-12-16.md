# Passivo da allowlist de migrations (2026-12-16)

Medido contra a `main` em `4de8cd265` e contra o ledger real de producao
(`supabase_migrations.schema_migrations`, 273 versoes).

| Situacao | Quantidade |
| --- | --- |
| Migrations no repositorio | 720 |
| Autorizadas em `scripts/db/apply-sicoob-migrations.mjs` antes | 160 |
| Aplicadas em producao mas fora da allowlist | 107 |
| Aplicadas, com hash conferido, agora autorizadas | 78 |
| Aplicadas com `statements` nulo no ledger (nao provaveis por hash) | 19 |
| Aplicadas com `name` nulo no ledger | 9 |
| Nome de arquivo invalido para a allowlist | 1 |
| No repositorio, sem registro no ledger | 452 |

## O que mudou

As 78 migrations historicas que estavam aplicadas em producao e fora da allowlist passaram a
ser autorizadas. `loadAuthorizedTargets()` agora devolve 238 targets e cada um teve o hash
`sha256` conferido contra o `statements` gravado no ledger — prova byte a byte de que o
arquivo do repositorio e o que foi aplicado.

Consequencia pratica: `--check` e `--require-applied` deixam de dar falso negativo e a
allowlist passa a descrever o banco. `--apply` continua pulando todas elas, porque ja estao
no ledger.

## O que ainda nao da para provar

### Sem `statements` no ledger (19)

O ledger registra a versao mas nao o SQL aplicado, entao nao existe hash a comparar:

20260911143000_sicoob_order_budget_atomicity.sql
20260912090000_sicoob_fulfillment.sql
20260912110000_sicoob_order_status_events.sql
20260912120000_sicoob_approval_policy_guards.sql
20260912140000_sicoob_approval_confirmation_followup.sql
20260912160000_sicoob_approval_policy_snapshot.sql
20260912170000_sicoob_reorder_atomic.sql
20260912180000_sicoob_finance_artwork.sql
20260912190000_sicoob_consolidation_distribution.sql
20260912200000_sicoob_kit_quote_atomic.sql
20260913120002_sicoob_reorder_atomic_followup.sql
20260913120003_sicoob_finance_artwork_followup.sql
20260913120004_sicoob_consolidation_distribution_followup.sql
20260913120005_sicoob_kit_quote_atomic_followup.sql
20260916100000_security_hardening.sql
20260916110000_fix_new_user_profile_trigger.sql
20260916120000_admin_audit_log_operations.sql
20260916130000_add_missing_fk_indexes.sql
20260927190000_atomic_quote_save.sql

### Sem `name` no ledger (9)

20260912100000_quote_versioning_atomic.sql
20260912130000_quote_versioning_family_roots.sql
20260912150000_quote_versioning_cycle_lock.sql
20260913120001_quote_versioning_atomic_followup.sql
20260922153000_quote_version_function_acl.sql
20260922154000_sales_goals_acl.sql
20260922155000_personalization_simulations_external_ids.sql
20260922160000_bitrix_secure_cache.sql

### Nome invalido (1)

`20251220181321_e148d318-752b-4c4a-8bb3-da2163faab3c.sql` — o nome da migration e um UUID,
que nao passa em `/^[a-z0-9_]+$/`. Autoriza-la exigiria afrouxar a regra de nome do script.

### Sem registro no ledger (452)

Migrations que existem no repositorio e nunca foram aplicadas. Precisam de triagem entre
"obsoleta" e "pendente de aplicacao" antes de qualquer limpeza.
