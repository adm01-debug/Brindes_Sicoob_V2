# DB-15 — Política unificada de soft-delete (lixeira) para entidades de negócio

- Origem: Pedidos (Banco e migrations)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: um pedido excluído some de vez, sem lixeira nem trilha para auditoria e LGPD.

## Estado real conferido

PARCIALMENTE PRONTO — o ADR 0008 ja aplicou a maior parte.

- Colunas `deleted_at`: `quotes`, `profiles`, `product_groups`, `product_components`,
  `product_component_locations`, `product_categories`.
- Trigger `deleted_at` → `is_active` (`sync_is_active_with_deleted_at()`) em `quotes` e
  `product_groups` — **faltava em `profiles`**, pendencia anotada pelo proprio ADR.
- RLS de `quotes` ja exige `deleted_at IS NULL` em `quotes_select_scope` e `quotes_role_access`:
  o excluido some para todo mundo — **inclusive para o admin**, e nao havia caminho de volta.

## O que foi entregue

`supabase/migrations/20261224210000_db15_lixeira_e_restauracao.sql`:

- **Trigger em `profiles`** (`sync_profiles_is_active`) fechando a pendencia do ADR.
- **`listar_orcamentos_excluidos(limite)`** — RPC `SECURITY DEFINER` que devolve a lixeira apenas
  para `admin`/`dev`, so com as colunas necessarias para decidir a restauracao. Foi por funcao, e
  nao por policy, porque as policies sao permissivas e um `OR` extra nao conseguiria enxergar alem
  do filtro sem repetir toda a regra de escopo.
- **`restaurar_orcamento_excluido(quote_id)`** — admin/dev devolve o orcamento; o trigger
  existente reativa `is_active`. Erro explicito (`P0002`) se o item nao esta na lixeira.
- **Tela** (`/admin/lixeira`): lista com numero, cliente, valor, autor, data e dias na lixeira, e
  botao Restaurar. Servico em `src/services/sicoob/quotesTrashService.ts`, com
  `diasNaLixeira()` e a constante de retencao de 5 anos do ADR.
- Rota, matriz RBAC (`AdminRoute`, `admin`, `mfaAal2`) e ADR 0008 atualizado.

## O que NAO foi coberto

- **Lixeira so de orcamentos.** Produtos, categorias e grupos usam `deleted_at` mas continuam sem
  tela de restauracao.
- Nao ha rotina de expurgo apos a retencao: o ADR permite hard delete depois de 5 anos, mas nada
  executa isso.
- A lixeira nao guarda o motivo da exclusao (quem excluiu e quando, sim — `deleted_at`).

## Camadas afetadas

- Migration nova (trigger + 2 RPCs).
- `src/services/sicoob/quotesTrashService.ts`, `src/pages/admin/AdminLixeiraPage.tsx`.
- Rota, matriz RBAC, `docs/adr/0008-unified-soft-delete-policy.md`.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Nenhuma policy existente foi alterada: orcamentos excluidos continuam invisiveis nas listas.
- `profiles` ganha o trigger de coerencia — passa a refletir `is_active` corretamente quando
  `deleted_at` e preenchido.

## Dependencias

- `sync_is_active_with_deleted_at()`, `has_role()` e os triggers de `quotes` (todos ja existentes).

## Criterio de aceite

- Orcamento excluido aparece em `/admin/lixeira` com os dados principais.
- Restaurar devolve o orcamento as listas normais, com `is_active = true`.
- Usuario sem papel admin/dev nao executa as RPCs (levantam `42501`).
- 5 testes de `diasNaLixeira` verdes.

## Estado final

- IMPLEMENTADO (codigo) — **NAO VERIFICADO EM BANCO/UI**: sem credencial do Supabase nesta sessao a
  migration nao foi aplicada; a lixeira nunca foi aberta com dados reais e a restauracao nunca foi
  executada. Verificado: `tsc --noEmit` limpo, `eslint` 0 erros, 5/5 testes,
  `check-migration-safety`, `check-sql-dialect` e `check-route-ref-usage` verdes.
