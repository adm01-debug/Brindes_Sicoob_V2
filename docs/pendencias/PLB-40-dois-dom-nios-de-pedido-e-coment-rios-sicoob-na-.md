# PLB-40 — Dois domínios de pedido e comentários Sicoob na tabela legada

- Origem: Pedido e execução (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: a conversa do pedido falha, e há dois "pedidos" diferentes para o mesmo usuário.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

comentários com FK para `sicoob_orders` e aposentar ou redirecionar o domínio legado.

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

- NAO INICIADO

### Estado real conferido em 2026-12-15 (producao)

- **RESOLVIDO** — o dominio de comentarios do pedido Sicoob existe separado e com integridade referencial.
- Medido em producao (`pg_constraint`): `sicoob_order_comments_order_id_fkey` = `FOREIGN KEY (order_id) REFERENCES sicoob_orders(id) ON DELETE CASCADE`; `sicoob_order_comments_parent_id_fkey` aponta para a propria tabela; `sicoob_order_comments_author_id_fkey` para `auth.users`. Ou seja, o INSERT de comentario em pedido Sicoob nao pode mais cair no dominio legado.
- RLS: 5 policies (`sicoob_comments_select_in_order_scope`, `insert_in_order_scope`, `update_self`, `delete_self_or_admin`, `deny_anon`).
- Codigo: `src/services/sicoob/orderService.ts:349-362` le e grava em `sicoob_order_comments` com o motivo escrito em comentario (PLB-40); `src/hooks/sicoob/useSicoobOrderComments.ts:10-14` documenta por que nao reaproveita `order_comments`.
- Volume atual: `sicoob_order_comments` 0 linhas e `order_comments` 0 linhas — a funcionalidade existe e esta pronta, mas ainda nao foi usada em producao.
- Dominio legado: `order_comments` continua com FK para `orders(id)` e e usado por `src/services/OrderService.ts:205` (pedidos do site, outro dominio). Aposenta-lo nao e regressao do PLB-40: sao dois produtos distintos, e o lado Sicoob ja nao o usa.
