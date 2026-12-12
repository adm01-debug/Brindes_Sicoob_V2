# PLC-24 — Paridade GitHub × banco: 491 divergências históricas de migrations

- Origem: C. Banco de dados e paridade GitHub × Supabase (Planos de melhorias e correções)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: G
- Impacto no negocio: ninguém consegue reconstruir o banco a partir do Git; uma recuperação de desastre ou um novo ambiente fica imprevisível.

## Estado real conferido

**Medido em 12/12/2026 — PARCIAL, com o ledger reconciliado.** Paridade atual: **268 versões no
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
