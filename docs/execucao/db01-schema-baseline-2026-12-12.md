# DB-01 / PLC-24 — baseline de schema versionado (12/12/2026)

Fecha o entregavel que faltava em DB-01 e PLC-24: **"gerar um `schema.sql` de baseline que
reproduza o banco"**. Ate hoje o repositorio nao reconstruia a producao — havia 482 versoes do
`supabase/migrations/` fora do ledger e o `scripts/db/apply-sicoob-migrations.mjs` so aplica os
alvos da allowlist. Recuperacao de desastre, projeto novo ou cooperativa nova dependiam de
alguem reconstruir o schema de cabeca.

## O que entrou

| Artefato | Papel |
| --- | --- |
| `supabase/schema-baseline.sql` | dump `schema-only` do schema `public` da producao |
| `scripts/db/dump-schema-baseline.mjs` | regenera o baseline e compara producao x baseline (`--check`) |

O dump e **schema-only**: nenhuma linha de dado, nenhum `GRANT`/owner (`--no-owner --no-privileges`).
Inclui tabelas, tipos, funcoes, policies de RLS, triggers, indices e views.

## Conteudo medido (projeto `cfmzkthhgliqelozlmwu`, 14/12/2026)

| Objeto | Quantidade |
| --- | ---: |
| tabelas | 268 |
| funcoes | 467 |
| policies | 678 |
| triggers | 227 |
| indices | 601 |
| views | 7 |
| linhas no arquivo | 47.816 |

O dump de 12/12 tinha 266 tabelas / 451 funcoes / 46.660 linhas. Entre as duas medicoes a
producao recebeu as migrations de EDG-12 (retry de Bitrix), SIC-022 (competencia de marca),
pre-login-ip-checks e as views de auditoria de arte/liquidacao; o baseline foi reextraido em
14/12 e o `--check` voltou a responder `Baseline em sincronia`.

`auth.uid()` aparece em 875 linhas do arquivo — as policies de RLS viajam com o baseline.

## Como regenerar

```bash
V='/home/joaquim_ataides/projetos/00 - Supabase - Credenciais/Brindes_Sicoob_V2.txt'
SENHA=$(grep -oP 'Senha Postgree:\s*\K.*' "$V" | tr -d '\r')
ENC=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1], safe=''))" "$SENHA")
export SUPABASE_DB_URL="postgresql://postgres.cfmzkthhgliqelozlmwu:${ENC}@aws-0-us-east-1.pooler.supabase.com:5432/postgres"

node scripts/db/dump-schema-baseline.mjs          # grava supabase/schema-baseline.sql
node scripts/db/dump-schema-baseline.mjs --check   # falha se producao divergir do baseline
```

Duas armadilhas resolvidas pelo script:

1. **Versao do pg_dump.** O servidor oficial roda PostgreSQL 17.6; o `pg_dump` 16 do PATH do
   container aborta com `server version mismatch`. O script procura o maior
   `/usr/lib/postgresql/<major>/bin/pg_dump` disponivel em vez de confiar no PATH.
2. **Token aleatorio do `pg_dump` >= 16.** Cada execucao emite `\restrict <token>` e
   `\unrestrict <token>` com valor aleatorio, o que impediria qualquer comparacao estavel. O
   script remove essas duas linhas antes de gravar; com isso `--check` e reproduzivel.

## Como restaurar

```bash
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/schema-baseline.sql
```

Depois de restaurar num projeto vazio, as migrations posteriores ao baseline precisam ser
aplicadas pelo caminho normal (`scripts/db/apply-sicoob-migrations.mjs`).

## O que o baseline NAO cobre

- Dados de linha (proposital).
- `GRANT`/owner — o Supabase ja nasce com os grants padrao por schema.
- Schemas gerenciados pela plataforma (`auth`, `storage`, `extensions`, `realtime`,
  `supabase_migrations`).
- Crons e secrets do Vault: `cron.job` fica fora do `public`.

## Gate automatico

O `.github/workflows/schema-baseline-drift.yml` roda `--check` semanalmente (terca 07:17 UTC) e
no `workflow_dispatch`, no environment `construction`, com `SUPABASE_DB_URL`. Sem o secret o job
sai verde com `::warning::` (mesmo padrao do `contexto.yml`), para nao travar PR de quem nao tem
acesso ao banco.

O step instala `postgresql-client-17` do repositorio PGDG: o runner traz a 16 e pg_dump de major
anterior ao servidor aborta com `server version mismatch`. O `findPgDump()` tambem passou a ler
`SHOW server_version_num` e escolher a major do proprio servidor — antes pegava a maior instalada
(19 nesta maquina), e um dump de major superior produz arquivo diferente sem mudanca de schema, o
que faria o `--check` acusar deriva permanente. Medido: dump da 17 e da 19 contra o servidor 17 sao
identicos byte a byte e duas execucoes seguidas do script geram o mesmo arquivo.

### Primeira medicao do gate (13/12/2026)

O baseline estava 1745 linhas atras da producao. Deriva real, toda ja em `supabase/migrations/`:

- `quotes.bitrix_sync_status`, `bitrix_sync_attempts`, `bitrix_sync_last_error`,
  `bitrix_sync_next_retry_at` + 2 CHECKs (EDG-12);
- `assert_sicoob_brand_actor(uuid, uuid)`;
- `claim_inbound_webhook_events(integer, integer, integer)`;
- corpos novos de `pa_budget_close_competence` e `create_sicoob_order_artwork_version`, e o
  indice `ux_sicoob_order_artwork_latest`.

O arquivo foi reextraido nesta PR; `--check` agora responde `Baseline em sincronia: 268 tabelas,
467 funcoes, 678 policies, 227 triggers, 601 indices`.

## O que continua fora do gate

A curadoria semantica, arquivo a arquivo, das ~460 migrations que estao fora do
`supabase_migrations.schema_migrations` (DB-01/PLC-24) nao vira gate: exige provar por arquivo se
o efeito esta no banco antes de mover para `migrations_archive/`. Mover em lote quebra a
reconstrucao do schema — que, no fim, ja e garantida pelo `schema-baseline.sql`.