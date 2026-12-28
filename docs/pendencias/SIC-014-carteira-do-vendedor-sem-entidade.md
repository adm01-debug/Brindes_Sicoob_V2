# SIC-014 — Carteira do vendedor sem entidade

- Origem: 2. Usuários e papéis (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o vendedor passa a ter carteira formal de PAs — recebe PA que nao abriu e
  enxerga os pedidos dele, sem depender de "quem criou o pedido".

## Estado real conferido

Antes desta entrega a carteira era derivada: `src/services/sicoob/statsService.ts`
(`getSellerDashboardStats`) contava `new Set(orders.pa_id)` dos pedidos com `created_by = sellerUserId`.
Nao existia tabela, RLS por carteira nem atribuicao de PA a vendedor. Consequencias reais:

- vendedor que cobria ferias de outro nao enxergava nada;
- RLS de leitura (`sicoob_actor_can_manage_fulfillment`) so liberava `created_by`, papel global ou PA do
  gerente — PA de outro vendedor ficava invisivel;
- o card "Clientes na Carteira" mentia: era "clientes que ja compraram comigo".

## O que foi entregue

Migration `supabase/migrations/20261225140000_sic014_carteira_do_vendedor.sql`:

- tabela `sicoob_carteira_vendedor` (cooperativa, vendedor, PA), UNIQUE `(vendedor_user_id, pa_id)`,
  indices por cooperativa e por PA, `updated_at` por trigger;
- `tg_sic014_valida_vinculo` recusa PA de outra cooperativa;
- RLS: SELECT para o proprio vendedor ou para quem gere a cooperativa
  (`sic014_pode_gerir_carteira`: admin, gestor de compras, comprador singular ou supervisor ativo da
  cooperativa); INSERT/UPDATE/DELETE so para a gestao; `anon` sem acesso;
- `sicoob_actor_can_manage_fulfillment` reescrita incluindo
  `sic014_actor_is_carteira_of(ator, o.pa_id)` — e por essa funcao que a RLS de `sicoob_orders`,
  itens, historico, documentos e storage ja libera leitura;
- RPCs `atribuir_pa_ao_vendedor` e `remover_pa_do_vendedor` (SECURITY DEFINER, `search_path` fixo),
  com checagem de permissao e de cooperativa.

Frontend:

- `src/hooks/sicoob/useCarteiraVendedor.ts` — `useCarteiraDaCooperativa`, `useMinhaCarteira`,
  `useAtribuirCarteira`, `useRemoverCarteira`;
- `src/pages/admin/AdminCarteiraVendedorPage.tsx` — selecao de cooperativa, atribuicao usuario × PA e
  carteira agrupada por vendedor com remocao; estados de carregando, erro e vazio;
- rota `/admin/carteira-vendedor` (`src/routes/config/admin.ts`) + `route-matrix.ts` (`AdminRoute`,
  admin, AAL2) e item no menu Financeiro (`SidebarReorganized.tsx`);
- `SellerDashboardPage` ganhou o card "Postos da carteira" (`useMinhaCarteira`);
- `getSellerDashboardStats` soma os PAs da carteira formal aos PAs dos pedidos proprios.

## O que NAO foi coberto

- Nao ha tela para o proprio vendedor pedir/aceitar carteira: a atribuicao e feita pela gestao.
- Vendas do mes continuam contando so pedidos `created_by = vendedor` (receita de quem vendeu), nao a
  carteira inteira — decisao proposital para nao inflar meta de quem nao fez a venda.
- Sem migracao de dados historicos: a carteira nasce vazia e e preenchida pela gestao.

## Camadas afetadas

- Banco: `sicoob_carteira_vendedor`, `sic014_pode_gerir_carteira`, `sic014_actor_is_carteira_of`,
  `sicoob_actor_can_manage_fulfillment`, `atribuir_pa_ao_vendedor`, `remover_pa_do_vendedor`,
  `tg_sic014_valida_vinculo`.
- Front: hooks, pagina admin, rota, matriz RBAC, sidebar, dashboard do vendedor, `statsService`.

## Regras de negocio

- Carteira e atribuicao explicitamente feita pela gestao da cooperativa; nunca automatica.
- Um vendedor so recebe PA da propria cooperativa (validado no banco, nao so na tela).
- Pedido passa a ser visivel ao vendedor pelo PA da carteira, nao apenas por autoria.
- Admin (`is_admin`) pode gerir a carteira de qualquer cooperativa.

## Raio de impacto

- Leitura de pedidos: `sicoob_orders`, `sicoob_order_items`, `sicoob_order_history`,
  `sicoob_order_item_logs`, `sicoob_approval_requests`, `sicoob_order_shipments`,
  `sicoob_order_invoices`, `sicoob_order_payments`, `sicoob_order_artwork_versions` e
  `storage.objects` (bucket `sicoob-order-documents`) — todos usam a funcao reescrita.
- Escrita de verba e aprovacoes nao mudaram; a funcao amplia somente leitura de vendedor.
- Dashboard do vendedor e contador "Clientes na Carteira".

## Dependencias

- `profiles.user_id`, `cooperativas`, `postos_atendimento`, `app_role` (`gestor_compras`,
  `comprador_singular`, `supervisor`, `gerente_pa`), `current_user_cooperativa_id()`.

## Criterio de aceite

- Gestor atribui PA ao vendedor; vendedor ve o PA no dashboard.
- Vendedor passa a ler pedido do PA da carteira que nao abriu (RLS via `sic014_actor_is_carteira_of`).
- PA de outra cooperativa e recusado pela RPC e pelo trigger.
- `anon` sem acesso a `sicoob_carteira_vendedor`.

## Estado final

- Implementado e commitado. Testes de regra (`tests/lib/carteira-vendedor.test.ts`) 5/5 verdes;
  `tsc --noEmit`, eslint (0 erros), `check-sql-dialect`, `check-migration-safety`,
  `check-migration-immutability` e `check-route-ref-usage` verdes.
- NAO VERIFICADO: migration nao aplicada em producao (sem credencial Supabase nesta sessao); RLS e as
  RPCs nunca executadas contra Postgres real; pagina nao aberta em navegador autenticado.
