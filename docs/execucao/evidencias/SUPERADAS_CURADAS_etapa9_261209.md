# SUPERADAS_CURADAS — Etapa 9 (09/12/2026)

A evidência curada em si já existe como código, em `scripts/db/classify-migrations-manifest.mjs`
(dict `SUPERADAS_CURADAS`, 15 chaves: 1 para o cluster `20250103_*` + 14 individuais) — este
documento não a reinventa, só traduz para prosa e **executa** o arquivamento dos 14 que ainda
estavam em `supabase/migrations/` (o 15º, o cluster, já estava arquivado desde 16/09/2026, ver
`supabase/migrations_archive/2025/README.md`).

Medido em 02/12/2026 (`migrations_manifest.json`) e reconferido em 09/12/2026 com consulta direta
(só leitura) ao banco de produção `cfmzkthhgliqelozlmwu` para as duas tabelas de maior sensibilidade
(auditoria e aprovação de orçamento):

```sql
select table_name, column_name, data_type from information_schema.columns
where table_schema='public' and table_name in ('audit_log','quote_approval_tokens')
order by table_name, ordinal_position;
```

`audit_log` em produção tem exatamente as 10 colunas de `20260916190000_create_audit_log.sql`
(`id, user_id, action, entity_type, entity_id, old_values, new_values, ip_address, user_agent,
created_at`) — não as de `20251227100004_audit_log_universal.sql` nem de
`20260109202835_4a232f3b-*.sql`, que também criam `audit_log` mas com `CREATE TABLE` simples
(sem `IF NOT EXISTS` num caso), confirmando que nunca rodaram contra o estado atual.
`quote_approval_tokens` em produção bate com `20260402112639_5bd2b86f-*.sql` (24 colunas, incluindo
`signature_hash`, `signature_evidence`, `signer_document`), não com `20251227100002_secure_approval_tokens.sql`.

## Os 14 arquivos

1. **`20241231000000_saved_filters.sql`** — filtros salvos passaram ao desenho de
   `20260317213620_*` (mesmas colunas, mesma ordem, de produção); este arquivo declara a coluna
   `entity_type`, que não existe — o front usa `context` (`src/components/filters/FilterPresets.ts:39`).
2. **`20250102000000_gifts_production.sql`** — catálogo local superado pelo catálogo externo
   `doufsxqlfjyuvxuezpln` (mesma evidência do cluster `20250103_*`).
3. **`20251214200524_1f519508-*.sql`** — tabela `products` local superada pelo catálogo externo
   (`supabase/functions/_shared/external-db-config.ts:19-20`); `product_sync_logs` refeita por
   `20260416200310_*`, coluna por coluna igual à produção.
4. **`20251215011449_730d6884-*.sql`** — `generated_mockups` passou ao desenho de
   `20260312115440_*:3-33`, que bate as 20 colunas e tipos de produção.
5. **`20251215164521_6de8b3bc-*.sql`** — `product_views` passou a `20260305220938_*:15-27` e
   `search_analytics` a `20260416231127_*`, ambas na forma de produção.
6. **`20251220110803_8253265f-*.sql`** — `quote_templates` recriada por `20260320171208_*:138-160`
   com a mesma lista de colunas, já em `CREATE TABLE IF NOT EXISTS`.
7. **`20251220181526_70f76277-*.sql`** — `follow_up_reminders` passou ao desenho de
   `20260317214344_7220ff37-*:46-65`, que é o que está em produção.
8. **`20251227100002_secure_approval_tokens.sql`** — colunas de `quote_approval_tokens` passaram ao
   desenho de `20260402112639_5bd2b86f-*:1-47`, confirmado ao vivo acima.
9. **`20251227100004_audit_log_universal.sql`** — `audit_log` passou ao desenho de
   `20260916190000_create_audit_log.sql:15-47`, confirmado ao vivo acima.
10. **`20260107013155_66a04f90-*.sql`** — `mockup_drafts` passou ao desenho de
    `20260304014707_95817329-*:3-20`, que está em produção.
11. **`20260108173818_1d94da3e-*.sql`** — `category_icons` com `UNIQUE` passou ao desenho de
    `20260305220938_80f39c81-*:3-13`, que está em produção.
12. **`20260109202835_4a232f3b-*.sql`** — mesma capacidade do item 9 (`audit_log`), registrada em
    migration separada; mesma evidência.
13. **`20260208141021_e00ee7e7-*.sql`** — bucket de storage `art-files` passou ao desenho de
    `20260416195918_397d6363-*:45-58`, que está em produção.
14. **`20260503151319_ae00211e-*.sql`** — tipo `app_role` passou ao desenho de
    `001_notification_system.sql`, que está em produção.

## Ação

Movidos para `supabase/migrations_archive/2026-12/` nesta sessão. Nenhum dos 14 estava em
`scripts/db/apply-sicoob-migrations.mjs` (confirmado antes do arquivamento) — mover não muda nenhum
comportamento de CI ou de aplicação em produção; é reorganização de arquivo imutável que nunca rodou.

## Escopo restante da Etapa 9

Esta curadoria fecha os 33/676 rotulados `superada` (19 já arquivados + 14 nesta sessão). Os outros
643 arquivos — 363 `aplicada`, 238 `nunca-aplicada`, 42 `conflitante` — não são afetados por este
documento. `nunca-aplicada` e `conflitante` não significam `superada`: são decisão de arquitetura
(aplicar, descartar ou corrigir conflito) que esta sessão não tomou.
