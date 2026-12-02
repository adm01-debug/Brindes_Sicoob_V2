# DB-01 — Passivo de 491 divergências de ledger (repositório × banco)

- Origem: Ledger e governança de schema (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: G
- Impacto no negocio: se for preciso recriar o banco (desastre, novo ambiente, nova cooperativa), o repositório não reconstrói o que está em produção.

## Estado real conferido

NAO IMPLEMENTADO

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
