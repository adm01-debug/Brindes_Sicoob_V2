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

## Conteudo medido (projeto `cfmzkthhgliqelozlmwu`, 12/12/2026)

| Objeto | Quantidade |
| --- | ---: |
| tabelas | 266 |
| funcoes | 451 |
| policies | 676 |
| triggers | 225 |
| indices | 595 |
| views | 5 |
| linhas no arquivo | 46.660 |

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

## O que falta para virar gate automatico

Rodar `--check` no CI exige `SUPABASE_DB_URL` como secret do workflow. Como `.github/**` esta na
regra 8 do fluxo do repositorio (decisao do dono), a fiacao fica para uma PR propria de workflow.
Hoje a verificacao roda localmente e por comando manual.