# DB-14 — Enums de status de pedido sem coluna

**Status:** PRONTO
**Prioridade:** P3
**Camada:** banco
**Migration:** `supabase/migrations/20261226090000_db14_remove_enums_status_mortos.sql`

## Auditoria original

"decidir entre enum e CHECK (e remover o enum morto); avaliar se 'pronto para
retirada' é etapa de negócio".

## Decisão: CHECK

O projeto já decidiu, na prática. `orders.status` nasceu como ENUM em inglês
(`20251220141234_*:29`, valores `pending`/`ready_for_pickup`/...) e foi refeito
como **texto com CHECK** em PT-BR: `orders_status_check` com
`rascunho`, `enviado_gestor`, `aprovado_gestor`, `enviado_vendedor`,
`em_producao`, `em_separacao`, `em_transporte`, `entregue`, `concluido`,
`cancelado` (`20260927200207_duplicate_order_atomic.sql:97-108`).

CHECK é a escolha certa aqui: a lista de etapas muda com regra de negócio, e
`ALTER TYPE ... ADD VALUE` não roda dentro de transação — cada etapa nova viraria
um deploy separado. `fulfillment_status` segue o mesmo caminho
(`orders_fulfillment_status_check`, `:109-112`).

## "Pronto para retirada" é etapa de negócio?

Já existe e está em uso. `fulfillment_status` tem consumidor real
(`OrderDetailHeader.tsx:29-30`, `OrderDetailPage.tsx:117`) e o ciclo de
atendimento cobre separação e entrega. Não há lacuna a implementar: a etapa já
está prevista no modelo vivo.

## O que a migration faz

Remove os dois tipos mortos, `public.order_status` e
`public.fulfillment_status`.

Antes de derrubar, um bloco `DO` conta dependentes em `pg_attribute` (colunas) e
`pg_proc` (argumentos de função). Se achar qualquer um, levanta exceção `2BP01`
nomeando a contagem e **não remove nada** — melhor parar com o motivo do que
descobrir depois que uma coluna sumiu junto.

## Verificação

Testado em Postgres 16 descartável (container local, apagado depois):

| Cenário | Resultado |
| --- | --- |
| Tipo sem dependente | `DO` → `DROP TYPE` ×2, 0 tipos restantes |
| Tipo com coluna dependente | para com `DB-14: 1 coluna(s) ainda usam ...`, enum preservado |

`node --check scripts/db/apply-sicoob-migrations.mjs` → OK, 275 entradas, a nova
na posição cronológica (antes de `20261231220000_sic002_*`).

## Não verificado

Aplicação em produção: sem credencial nesta sessão. Entra pelo workflow de
migrations aprovado.
