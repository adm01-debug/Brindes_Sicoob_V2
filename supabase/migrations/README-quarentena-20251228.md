# Migrations-esqueleto de 2025-12-28 (DB-02)

Os 12 arquivos `2025122810000[1-9]_*.sql` e `2025122810001[0-2]_*.sql` criam tabelas com
apenas `id`, `created_at`, `updated_at`, um índice em `created_at` e uma policy de RLS
`USING (true)`. Não têm coluna de domínio: não modelam feature flags, analytics, cache,
sessão WebSocket nem 2FA — apenas reservam o nome da tabela.

## Situação medida

Consulta direta em produção (projeto `cfmzkthhgliqelozlmwu`, dez/2026) em `pg_class`:
**nenhuma** dessas 12 tabelas existe em `public`. Ou seja, os arquivos nunca chegaram ao
banco — foram mergeados no repositório como rascunho e ficaram como ruído de auditoria.

O código de `src/` e de `supabase/functions/` não consulta nenhuma delas. As únicas
ocorrências do nome são `SYSTEM_TABLES` em `supabase/functions/_shared/external-db-config.ts`,
que é **lista de bloqueio** (defesa contra leitura indevida) e está correta em manter os
nomes: se um dia a tabela existir, ela já nasce bloqueada para o DataHub.

## Decisão

Os arquivos permanecem no repositório porque o gate `check-migration-immutability` proíbe
remover ou editar migration já presente em `origin/main` — e o gate está certo: apagar o
arquivo sem apagar o registro em `supabase_migrations.schema_migrations` faz disco e banco
divergirem. Como em produção nunca foram aplicados, não há o que reconciliar.

Se feature flags, analytics próprio, cache, sessões WebSocket ou versionamento de template
voltarem ao roadmap, **não reative estes arquivos**: desenhe o schema real (colunas de
domínio, FKs, RLS por `auth.uid()` e não `USING (true)`) em uma migration nova.

Colisões de nome já resolvidas em migrations reais posteriores:

| Esqueleto | Tabela real em uso |
|---|---|
| `20251228100008_rate_limits.sql` | `request_rate_limits` |
| `security_settings` (citado em docs) | `access_security_settings` |
| `20251228100001_quote_versioning.sql` | `quote_versions` (criada por migration real) |
| `20251228100002_scheduled_reports.sql` | `scheduled_reports` (criada por migration real) |
