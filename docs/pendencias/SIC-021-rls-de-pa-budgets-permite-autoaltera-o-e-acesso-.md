# SIC-021 — RLS de pa_budgets permite autoalteração e acesso entre cooperativas

- Origem: 3. Verba/orçamento por PA e competência (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P0 | Esforco: P
- Impacto no negocio: um PA pode aumentar a própria verba e um gestor pode mexer na verba de outra cooperativa.

## Estado real conferido

PRONTO em main e877d0c58 (aplicacao em producao NAO CONFIRMADA nesta sessao - RLS ativo pre-existia na migration 20260503 (cooperativa_budgets/pa_budgets) e o REST nao expoe guards RESTRICTIVE/REVOKE; conferir pg_policies via SQL direto). Migration `supabase/migrations/20261013115605_harden_sicoob_budget_authority.sql`: 4 guardas RESTRICTIVE por tabela em pa_budgets (l.66-? SELECT, UPDATE em 185-) e cooperativa_budgets (l.190-246), postflight auto-verificador (l.331-387). REVOKE INSERT/UPDATE/DELETE de authenticated sobre pa_budgets (l.252) e cooperativa_budgets (l.260); INSERT/UPDATE apenas de colunas autorizadas `pa_id, ano, mes, verba_total, limite_alcada, observacoes` (l.254-257, 262-265). `guard_profile_authority_fields` impede troca de vinculo/al?ada/estado na auto-edicao (l.271-329).

## O que falta (auditoria)

RLS — limitar ao escopo da cooperativa, proibir o solicitante de alterar a própria verba ou alçada e fazer ajustes só por RPC com trilha. Confirmar em `pg_policies` no banco (ABERTO: sem acesso SQL direto nesta sessao; `check_migration_status` so comprova RLS habilitado, pre-existente).

## Camadas afetadas

- Banco (RLS, grants, trigger em profiles)


## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- pa_budgets, cooperativa_budgets, profiles


## Dependencias

- 

## Criterio de aceite

- 

## Estado final


- CONFIRMADO em 2026-11-21 via `pg_policies` (SQL direto, Management API): guards RESTRICTIVE
  aplicados em `pa_budgets` e `cooperativa_budgets` — `pa_budgets_anon_deny`/
  `cooperativa_budgets_anon_deny` (ALL, role anon, qual=false),
  `pa_budgets_active_scope_{insert,select,update,delete}_guard`,
  `cooperativa_budgets_active_scope_*_guard`, consolidados `sicoob_merged_*`. Migration
  20261013115605 APLICADA no banco de producao.
- **Comportamento EXERCITADO — a ressalva anterior estava desatualizada (medido em 01/12/2026).**
  `scripts/qa/simular-autoridade-verbas-sicoob.py` (292 linhas) roda **no CI**, no passo
  "Simular autoridade e isolamento das verbas Sicoob" de `.github/workflows/ci.yml`, contra um
  PostgreSQL descartavel, e cobre justamente o que faltava: gestor da cooperativa A altera o PA da
  propria cooperativa e nao enxerga nem altera o da B (`:136-139`); gerente do PA nao consegue
  mexer no proprio `limite_alcada` (`:142`); `verba_consumida` recusado por permissao para gestor e
  gerente (`:146-156`); gestor com vinculo inativo nao enxerga nada (`:158`). Nao e necessario
  escrever cenario novo nem exercitar em producao.
- Observacao de dado: `pa_budgets` tem 6 linhas e `cooperativa_budgets` 1 em producao (contagem de
  01/12/2026) — a frase "sem dados reais" tambem estava desatualizada. Mesmo assim o exercicio de
  escrita pertence ao banco descartavel, nunca a producao.

- FECHADO em 2026-12-02. O que faltava era exercitar o comportamento, e isso **já roda no CI**:
  `scripts/qa/simular-autoridade-verbas-sicoob.py` sobe um Postgres descartável e assegura, com
  papéis reais, que o gestor da cooperativa A só vê a verba dela (l.136-137), consegue alterar a
  própria verba mas não a da cooperativa B (l.138-139), que o gerente não consegue subir
  `limite_alcada` (l.142, permanece 500), que nem gestor nem gerente alteram `verba_consumida`
  (l.154-156) e que gestor inativo não vê nada (l.158). O script é passo obrigatório de
  `.github/workflows/ci.yml:121` e de `.github/workflows/sicoob-ci.yml:51`. Com a migration
  20261013115605 já aplicada em produção (confirmado em 21/11 via `pg_policies`), a regra está
  no banco e a catraca está no CI.

- Reconfirmado em 17/12/2026 direto em producao: `pg_class` traz `relrowsecurity=t` em `pa_budgets`, `pg_trigger`
  lista `trg_pa_budget_value_authority_ins/upd/del` e `trg_pa_budget_respects_cooperativa_ceiling`, e
  `pg_policies` mantem `pa_budgets_anon_deny` (qual=false) e os quatro `pa_budgets_active_scope_*_guard`.
