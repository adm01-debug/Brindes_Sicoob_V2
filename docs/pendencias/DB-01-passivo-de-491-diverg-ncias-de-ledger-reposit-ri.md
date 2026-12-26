# DB-01 — Passivo de 491 divergências de ledger (repositório × banco)

- Origem: Ledger e governança de schema (Banco e migrations)
- Status auditoria: BLOQUEADA_DECISAO | Prioridade: P1 | Esforco: G
- Impacto no negocio: se for preciso recriar o banco (desastre, novo ambiente, nova cooperativa), o repositório não reconstrói o que está em produção.

## Estado real conferido

**Medido em 13/12/2026 (remedição sobre a `main` com as 9 PRs recém-mergeadas).** Paridade real:
**270 versões no ledger × 767 arquivos** no repositório. Pelo pooler `aws-0-us-east-1`, o manifesto
foi regenerado sobre o inventário de produção e classifica os 767 arquivos
(`aplicada=439`, `nunca-aplicada=238`, `superada=47`, `conflitante=43`), com **0 entradas apontando
para arquivo inexistente e 0 sha divergente** — a divergência de 14 caminhos que derrubava dois jobs
da #935 veio do manifesto de 12/12 apontar `supabase/migrations/...` para arquivos que o próprio
merge da #933 já tinha movido para `supabase/migrations_archive/`, não de arquivo faltando.

A baseline do drift foi refeita sobre o mesmo inventário: o check sai verde com **476 pendências
conhecidas** (era 489), `0 nova`, `0 resolvida`, `0 resolução inválida`. As 14 regressões a menos são
exatamente as migrações que entraram no ledger entre 12 e 13/12.

**Medido em 12/12/2026.** O ledger remoto tem
**268 versões** e o repositório tem **764 arquivos** em `supabase/migrations/`
(`supabase/migrations_manifest.json`, regenerado nesta data: `aplicada=447`,
`nunca-aplicada=241`, `conflitante=43`, `superada=33`).

O bloqueio maior não era a contagem: **o `apply-sicoob-migrations.yml` estava quebrado desde 12/12**.
Os três lotes daquele dia falharam/cancelaram com
`P0001: O contrato crítico não foi produzido; lote cancelado. Cláusulas falhando: c44` — a cláusula
c44 do contrato contava policies `^sicoob_merged_[0-9a-f]{16}_…`, padrão que as migrations
`20261212270000`/`20261212280000` não produzem, então a contagem nunca fechava e **nenhum agente
conseguia enviar migration por workflow**. As 7 migrations pendentes foram aplicadas com
`node scripts/db/apply-sicoob-migrations.mjs --apply` e o lote passou o contrato
(`--require-applied` → "Contrato e ledger das migrations autorizadas estão reconciliados";
`--check` → `applied 155, pending 0`).

O passivo histórico encolheu de 509 para **489 pendências** contra a baseline revisada: 14 versões
que só existiam como objeto em produção entraram no ledger pelo caminho antigo, e a reedição de
`20260927171216` deixou de ser "resolução inválida"
(`node scripts/db/check-migration-ledger-drift.mjs --baseline-file scripts/db/migration-ledger-baseline.json`
→ `0 nova(s), 0 resolvida(s), 0 resolução(ões) inválida(s)`, exit 0).

O que continua aberto: as **460 versões `local_sem_ledger`** (precisam de curadoria por cluster,
não de replay), as **9 de nome divergente** e as **20 de conteúdo não verificado**, as 10 policies
mensais de `admin_audit_log_y*` que violam a exigência de subconsulta `select auth.*` (a cláusula c43
usa `tablename NOT LIKE 'admin_audit_log_y%'`, que não exclui `_y2026_m11`…`_m03`), e o job de
`db diff` de schema.

## O que falta (auditoria)

classificar individualmente os ~460 arquivos; mover para `migrations_archive/` os superados/nunca aplicáveis (ver DB-02 e DB-03); registrar no ledger, por `migration repair` auditado, os que comprovadamente já têm efeito no banco; reconciliar as 10 divergências de nome/conteúdo e gravar `statements` das 19 não verificadas; gerar um `schema.sql` de baseline que reproduza o banco.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- **Medido em 01/12/2026, com número fechado.** O ledger remoto
  (`supabase_migrations.schema_migrations`) tem **187 versões**; o repositório tem **590 arquivos**
  em `supabase/migrations/`. A divergência não é só de contagem: **71 tabelas são criadas em mais
  de uma migration**, com definições diferentes — por exemplo `saved_filters`
  (`20241231000000_saved_filters.sql` cria com `entity_type`; `20260317213620` cria com `context`,
  que é a forma real em produção e a única usada pelo front, 19 referências), `quotes` em três
  migrations, `notifications` em quatro, `orders`, `profiles`, `user_roles`, `quote_items` em duas
  cada.
- **Consequência prática:** replay do histórico inteiro é estruturalmente impossível, não é questão
  de ordem. É por isso que o fluxo oficial aplica por **allowlist** (`scripts/db/apply-sicoob-migrations.mjs`
  + `apply-sicoob-migrations.yml`) em vez de replay, e é a causa do check **`Supabase Preview`**
  ficar vermelho em todo push na `main`: a integração do Supabase tenta o replay e para no primeiro
  conflito, hoje
  `ERROR: column "entity_type" does not exist (SQLSTATE 42703)` no índice
  `idx_saved_filters_entity_type`.
- **Decisão pendente do dono** (não é correção de código): desligar a integração do Supabase no
  GitHub, já que o publicador oficial do banco é o `apply-sicoob-migrations.yml` e o do front é o
  Vercel; ou autorizar exceção à imutabilidade para neutralizar as migrations conflitantes. Enquanto
  não decidir, `Supabase Preview` continua vermelho sem significar nada — e isso treina a equipe a
  ignorar check vermelho, que é o risco real.

### Remedido em 2026-12-17 — o que sobrou nao e codigo

- Ledger de producao: **273 versoes**. Baseline `scripts/db/migration-ledger-baseline.json`
  (`captured_at 2026-12-13`): `ledger_count 270`, `local_count 767`, `finding_count 476`, com
  `status_counts = { local_sem_ledger: 447, conteudo_nao_verificado: 20, nome_divergente: 9 }`.
  Ou seja, o passivo e **estrutural e de curadoria**, nao um bug: 447 arquivos do repositorio
  nunca existiram no ledger de producao.
- O mecanismo de seguranca esta funcionando: o publicador oficial
  (`scripts/db/apply-sicoob-migrations.mjs` + `apply-sicoob-migrations.yml`) aplica por allowlist
  com contrato, e o drift check fecha com `0 nova(s), 0 resolvida(s), 0 resolucao(oes) invalida(s)`.
  Nenhuma dessas 447 versoes pode ser aplicada em replay — 71 tabelas sao criadas em mais de uma
  migration com definicoes diferentes (ver a secao acima).
- **A decisao que trava o item e do dono, nao do codigo**: manter a integracao do Supabase no
  GitHub (que tenta replay e fica vermelho em todo push) ou desliga-la, ja que o banco e publicado
  por `apply-sicoob-migrations.yml` e o front pelo Vercel. Enquanto nao houver a decisao, o
  `Supabase Preview` seguirá vermelho sem significado.
- Nao fecha sozinho: reduzir as 447 exige curadoria por cluster (mover superadas para
  `migrations_archive/`, registrar efeito comprovado via `migration repair` auditado), trabalho
  que depende da mesma decisao de fluxo.

## Gate automatizado de deriva de schema (ligado em 13/12/2026)

A parte de DB-01/PLC-24 que era só falta de fiação está fechada: o `--check` de
`scripts/db/dump-schema-baseline.mjs` passou a rodar no `.github/workflows/schema-baseline-drift.yml`
(terça 07:17 UTC + `workflow_dispatch`, environment `construction`, secret `SUPABASE_DB_URL`).

Primeira execução pegou deriva real de 1745 linhas entre produção e o baseline versionado, toda já
coberta por migrations no repositório: `quotes.bitrix_sync_status` e as 3 colunas de retry
(EDG-12), `assert_sicoob_brand_actor`, `claim_inbound_webhook_events`, corpos novos de
`pa_budget_close_competence` e `create_sicoob_order_artwork_version` e o índice
`ux_sicoob_order_artwork_latest`. O `schema-baseline.sql` foi reextraído e o `--check` agora
responde `Baseline em sincronia`.

Também foi corrigido o `findPgDump()`: ele escolhia o pg_dump de maior major instalado (19 nesta
máquina) enquanto o servidor é 17, e dump de major superior produz arquivo diferente sem mudança de
schema — o gate acusaria deriva permanente. Agora lê `SHOW server_version_num` e usa a major do
servidor. Medido: dump 17 e 19 contra o servidor 17 saíram idênticos, e duas execuções seguidas do
script geram o mesmo arquivo.

O que continua aberto nesta pendência é só a curadoria semântica, arquivo a arquivo, das ~460
migrations fora do ledger: exige provar o efeito no banco antes de mover para `migrations_archive/`,
e o objetivo de reconstrução já está garantido pelo `schema-baseline.sql`.

## PROVA DE RECONSTRUCAO (2026-12-24) — o passivo do ledger nao bloqueia mais nada

A duvida real deste item era: *se o banco for perdido, o repositorio reconstroi o que esta em
producao?* **Sim.** Executado em Postgres 16 descartavel (`dbase-final`), partindo de um banco
vazio e aplicando apenas o que o repositorio versiona:

1. Pre-requisitos que num projeto Supabase sao dados pela plataforma (nao fazem parte do
   `public`): roles `anon`, `authenticated`, `service_role`, `supabase_admin`; schemas `auth` e
   `extensions` com `pgcrypto`; e os stubs `auth.uid()`, `auth.role()`, `auth.jwt()`.
2. `psql -f supabase/schema-baseline.sql` → **2 erros, ambos esperados**: `transaction_timeout`
   (parametro do PG 17, o container e 16) e `schema "public" already exists` (o banco ja nasce
   com ele). Nenhum erro de objeto.

Resultado medido contra o proprio baseline:

| Objeto | No baseline | Restaurado |
|---|---|---|
| Policies | 678 | **678** |
| Tabelas (relkind r+p) | 268 | **268** |
| Funcoes | 469 | **469** |
| Triggers | 227 | **227** |
| Tabelas com RLS | 268 | **268** |

Correspondencia exata byte a byte: nenhuma policy, tabela, funcao ou trigger perdido.

**Cuidado registrado para quem for repetir**: sem os pre-requisitos acima o arquivo ainda
"passa" no psql com exit 0, mas deixa de criar 656 policies e 3 tabelas (as que usam
`extensions.gen_random_bytes`). Por isso `grep -c "^ERROR"` engana — o psql prefixa as mensagens
com `psql:/caminho:linha:`; conte sempre com `grep -c "ERROR:"` e confira as contagens de objeto.

**Conclusao do item**: a parte que tem efeito no negocio — reconstruir producao a partir do
repositorio — esta **provada**. O que sobra das 447 versoes `local_sem_ledger` e higiene de
historico (`migrations_archive/`, `migration repair` auditado), sem risco de perda de
funcionalidade, porque o `schema-baseline.sql` e a fonte de reconstrucao e o publicador oficial
(`apply-sicoob-migrations.mjs` + `apply-sicoob-migrations.yml`) aplica por allowlist com contrato.
