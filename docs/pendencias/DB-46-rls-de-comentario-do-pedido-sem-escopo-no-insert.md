# DB-46 — RLS de comentario do pedido sem escopo no INSERT

- Origem: Auditoria de PRs descartadas (18/12/2026) — PR #925, fechada sem merge
- Status auditoria: AGUARDA DONO (codigo pronto) | Prioridade: P0 | Esforco: P
- Impacto no negocio: qualquer usuario autenticado grava comentario em qualquer pedido Sicoob, inclusive
  de outra cooperativa ou de pedido que nao existe. O comentario entra na trilha do pedido de outro.

## Estado real conferido (18/12/2026, producao `cfmzkthhgliqelozlmwu`)

Consulta a `pg_policy` na tabela `public.sicoob_order_comments`:

| policy | cmd | WITH CHECK medido |
| --- | --- | --- |
| `sicoob_comments_insert_in_order_scope` | INSERT | `(author_id = ( SELECT auth.uid() AS uid))` |
| `sicoob_comments_select_in_order_scope` | SELECT | USING com `EXISTS (... sicoob_orders o WHERE o.id = order_id)` |

O INSERT perdeu o `AND EXISTS (SELECT 1 FROM public.sicoob_orders o WHERE o.id = order_id)` que a
leitura ainda tem.

**Como aconteceu.** A migration original `20261212200000_plb40_sicoob_order_comments.sql:41-47` tinha o
predicado. A `20261212270000_guardas_c44_c50_policies.sql:14-19` (PR #926) recriou a policy para por o
`auth.uid()` em subconsulta — exigencia da clausula c44 do aplicador — e no caminho deixou o `EXISTS` de
fora. Foi acidente de reescrita: o assunto da PR era o initplan, nao o escopo. A PR #925 tratava do mesmo
tema e foi fechada sem merge; ninguem notou que a versao mesclada vinha sem o predicado.

**Por que isso e explorável.** O front grava direto na tabela, com o `order_id` vindo do cliente
(`src/services/sicoob/orderService.ts:377-394`). Nao ha RPC, trigger nem validacao intermediaria —
confirmei: `pg_trigger` em `public.sicoob_order_comments` retorna 0 linhas (fora os internos). A RLS era
a unica tranca.

A policy de PLB-18 recriada na mesma migration (`art_file_attachments_select_scope`) **esta integra** —
comparei com a original `20261212230000:126-136`. A perda e so nesta.

## O que foi feito

- `supabase/migrations/20261219000000_plb40_restaura_escopo_do_insert_de_comentario.sql`: recria a policy
  com o `EXISTS` **e** a forma em subconsulta, respeitando c44 e c50. Idempotente, nao toca nas outras 4
  policies.
- Entrada na allowlist: `scripts/db/apply-sicoob-migrations.mjs` com o sha256
  `caedeace52486bbda75ae11bbba290a05f5004df0547ad6efda92b4d199c14a4`.
- Teste: `tests/migrations/plb40-escopo-insert-comentario.test.ts` (8 casos), incluindo catraca de
  historia que reprova se alguem editar a migration mesclada em vez de corrigir por delta.

## O que falta — **chame o dono**

DDL em producao. Pelo `AGENTS.md`, a PR fica aberta e o dono decide. Depois do merge:
`apply-sicoob-migrations.yml` (dispatch com `APLICAR`, environment `construction`), e so entao a policy
muda em producao. Ate la o buraco segue aberto.

## Criterio de aceite

- [x] Migration recria a policy com `EXISTS` de `sicoob_orders` e `author_id = (SELECT auth.uid())`.
- [x] Respeita c44 (sem `auth.uid()` cru) e c50 (`TO authenticated`).
- [x] Allowlist com sha256 conferido.
- [x] `check-migration-immutability` passa (nenhuma migration mesclada alterada).
- [ ] Aplicada em producao via `apply-sicoob-migrations.yml` — **depende do dono**.
- [ ] Reconferir `pg_policy` depois da aplicacao.

## Estado final

- AGUARDA DONO. Codigo pronto e testado; a aplicacao em producao e decisao dele.
