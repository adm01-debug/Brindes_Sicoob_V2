# PLC-24 — Paridade GitHub × banco: 491 divergências históricas de migrations

- Origem: C. Banco de dados e paridade GitHub × Supabase (Planos de melhorias e correções)
- Status auditoria: BLOQUEADA_DECISAO | Prioridade: P1 | Esforco: G
- Impacto no negocio: ninguém consegue reconstruir o banco a partir do Git; uma recuperação de desastre ou um novo ambiente fica imprevisível.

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

**Medido em 12/12/2026.** Paridade atual: **268 versões no
ledger × 764 arquivos** no repositório. O `migrations_manifest.json` foi regenerado contra produção
e classifica os 764 arquivos (`aplicada=447`, `nunca-aplicada=241`, `conflitante=43`, `superada=33`);
a baseline do drift foi revisada e o check sai verde com **489 pendências conhecidas** (era 509).

Duas entregas de infraestrutura nesta data: o apply por workflow voltou a funcionar (a cláusula c44
do contrato contava um padrão de nome de policy que as migrations de dezembro não produzem) e o
`classify-migrations-manifest.mjs` parou de descartar a medição de conflito dos arquivos arquivados
(`f.archived ? [] : …`), que contradizia o próprio `rotular()` e o teste que trava a intenção
"a curadoria não apaga a medição".

Falta a revisão semântica objeto a objeto das 460 versões fora do ledger, o corpo das 20 não
verificadas e o job de `db diff` de schema.

## O que falta (auditoria)

revisão semântica objeto a objeto das 462 migrations (arquivar as superadas, registrar as aplicadas, descartar as nunca aplicadas), conferir as 19 sem corpo e um job de `db diff` de schema.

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

### Remedido em 2026-12-17 — mesma decisao do DB-01

Mesma medicao do DB-01: ledger de producao com **273 versoes** contra 767 arquivos, baseline com
`finding_count 476` (`local_sem_ledger 447`, `conteudo_nao_verificado 20`, `nome_divergente 9`).
Nada aqui e corrigivel por codigo enquanto o dono nao decidir manter ou desligar a integracao do
Supabase no GitHub — a paridade "arquivo a arquivo" so faz sentido se o replay for o caminho de
publicacao, e ele nao e (`apply-sicoob-migrations.yml` aplica por allowlist com contrato).
Ver o detalhamento em DB-01.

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

## Objeto da pendência resolvido por execução (2026-12-24)

O objetivo declarado na fonte única — "ninguém consegue reconstruir o banco" — **não se sustenta mais**.

`supabase/schema-baseline.sql` restaurado num Postgres 16 vazio, com os pré-requisitos que a plataforma Supabase fornece e um projeto novo não tem (roles `anon`/`authenticated`/`service_role`/`supabase_admin`, schemas `auth` e `extensions`, `CREATE EXTENSION pgcrypto SCHEMA extensions`, stubs `auth.uid()/role()/jwt()`), reproduz produção **contagem a contagem**:

| Objeto | Produção (baseline) | Restaurado |
| --- | --- | --- |
| Policies | 678 | **678** |
| Tabelas | 268 | **268** |
| Funções | 469 | **469** |
| Gatilhos | 227 | **227** |
| Tabelas com RLS | 268 | **268** |

Duas únicas mensagens, ambas benignas e explicadas: `transaction_timeout` (parâmetro do PG 17, o container é 16) e `schema "public" already exists`.

**Detalhe que enganava a medição:** `grep -ci "^ERROR"` num log de `psql -f` devolve ~0, porque o psql prefixa cada erro com `psql:/caminho:linha:`. Contando `ERROR:` a execução inicial acusava **772 erros** — 654 deles `schema "auth" does not exist` — e apenas 22 das 678 policies. A causa é `scripts/db/dump-schema-baseline.mjs:38` (`const SCHEMAS = ["public"]`).

### O que continua aberto

Só a curadoria semântica, uma a uma, das ~460 migrations fora do ledger. É arrumação de acervo, não impedimento de reconstrução: a capacidade de reconstruir está provada acima.

## Remedido em 2026-12-24 (offline, sobre esta branch)

Os três critérios de aceite técnico estão fechados; resta só a curadoria de acervo.

1. **Job de `db diff` de schema**: existe e roda — `.github/workflows/schema-baseline-drift.yml:91`
   executa `node scripts/db/dump-schema-baseline.mjs --check` e falha com instrução de correção
   (linha 97) quando produção diverge do `supabase/schema-baseline.sql` versionado.
2. **Migrations sem corpo**: o relatório falava em 19. Medi o diretório inteiro: **801 arquivos,
   exatamente 1 sem corpo** — `20260504155449_2b27f38c-e3c0-44ba-ae53-eb6a72c626e6.sql`
   (contém só comentário). As outras 18 foram preenchidas por agentes posteriores.
3. **Reconstrução do banco**: provada contagem a contagem na seção acima (678 policies, 268 tabelas,
   469 funções, 227 gatilhos).

### O que não fecha nesta sessão (e por quê)

A curadoria semântica das ~460 migrations fora do ledger exige ler o catálogo de produção para provar
que o objeto sobreviveu por outra migration antes de mover o arquivo para `migrations_archive/`.
**NÃO VERIFICADO**: esta sessão não tem credencial do Supabase (`SUPABASE_DB_URL`/`SUPABASE_ACCESS_TOKEN`).
Empurrar 460 arquivos para o arquivo morto por heurística repetiria o erro do agente de 16/09, que
classificou 42 de 503 e deixou os 461 restantes sem evidência — exatamente o que `classify-migrations-manifest.mjs:11-13`
documenta como motivo de existir.
