# Arquivo morto — dezembro/2026 (Etapa 9)

Migrations que **nunca devem ser aplicadas** — mantidas só como histórico. Fora de
`supabase/migrations/` para que `db push`/`migration repair` nunca as considere pendentes.
Nenhum destes 14 arquivos está em `scripts/db/apply-sicoob-migrations.mjs` (confirmado antes do
arquivamento): não estavam autorizados a aplicar, então mover não muda nenhum comportamento de CI.

Rotuladas `superada` em `supabase/migrations_manifest.json` (Etapa 9): o objeto que cada uma declara
não existe em produção no desenho descrito pelo arquivo, porque uma migration posterior recriou o
mesmo objeto com forma diferente — e é essa forma posterior que está em produção hoje. Evidência
completa (coluna por coluna) em `docs/execucao/evidencias/SUPERADAS_CURADAS_etapa9_261209.md`.

| Arquivo | Capacidade superada por |
|---|---|
| `20241231000000_saved_filters.sql` | `20260317213620_*` (mesmas colunas de produção; front usa `context`, não `entity_type`) |
| `20250102000000_gifts_production.sql` | catálogo externo `doufsxqlfjyuvxuezpln` |
| `20251214200524_1f519508-*.sql` | catálogo externo; `product_sync_logs` por `20260416200310_*` |
| `20251215011449_730d6884-*.sql` | `generated_mockups` por `20260312115440_*` |
| `20251215164521_6de8b3bc-*.sql` | `product_views`/`search_analytics` por `20260305220938_*`/`20260416231127_*` |
| `20251220110803_8253265f-*.sql` | `quote_templates` por `20260320171208_*` |
| `20251220181526_70f76277-*.sql` | `follow_up_reminders` por `20260317214344_*` |
| `20251227100002_secure_approval_tokens.sql` | `quote_approval_tokens` por `20260402112639_*` |
| `20251227100004_audit_log_universal.sql` | `audit_log` por `20260916190000_create_audit_log.sql` |
| `20260107013155_66a04f90-*.sql` | `mockup_drafts` por `20260304014707_*` |
| `20260108173818_1d94da3e-*.sql` | `category_icons` por `20260305220938_*` |
| `20260109202835_4a232f3b-*.sql` | `audit_log` por `20260916190000_create_audit_log.sql` |
| `20260208141021_e00ee7e7-*.sql` | bucket `art-files` por `20260416195918_*` |
| `20260503151319_ae00211e-*.sql` | tipo `app_role` por `001_notification_system.sql` |

Confirmado por consulta direta (só leitura) ao banco de produção em 09/12/2026: `audit_log` e
`quote_approval_tokens` têm hoje exatamente as colunas das migrations posteriores listadas acima, não
as destes 14 arquivos.
