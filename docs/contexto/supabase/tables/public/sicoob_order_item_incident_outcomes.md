# public.sicoob_order_item_incident_outcomes

> PLB-27: desfecho da ocorrencia por item do pedido (reposicao, coleta, credito, reembolso ou sem acao).

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `incident_id` | `uuid` | não |  |  |  |
| 3 | `order_id` | `uuid` | não |  |  |  |
| 4 | `order_item_id` | `uuid` | não |  |  |  |
| 5 | `solucao` | `text` | não |  |  |  |
| 6 | `quantidade` | `integer` | não |  |  |  |
| 7 | `valor_afetado` | `numeric(12,2)` | não |  |  | Valor do item proporcional a quantidade afetada. Nao altera sicoob_orders.total_amount: pedido confirmado tem verba consumida e total congelado. |
| 8 | `ativo` | `boolean` | não | `true` |  |  |
| 9 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `revoked_at` | `timestamp with time zone` | sim |  |  |  |
| 11 | `revoked_by` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sicoob_item_incident_outcomes_uma_por_par | UNIQUE | `UNIQUE (incident_id, order_item_id)` |  |  | sim |
| sicoob_order_item_incident_outcomes_incident_id_fkey | FOREIGN KEY | `FOREIGN KEY (incident_id) REFERENCES sicoob_order_incidents(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_order_item_incident_outcomes_order_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_id) REFERENCES sicoob_orders(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_order_item_incident_outcomes_order_item_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_item_id) REFERENCES sicoob_order_items(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_order_item_incident_outcomes_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sicoob_order_item_incident_outcomes_quantidade_check | CHECK | `CHECK (quantidade > 0)` |  |  | sim |
| sicoob_order_item_incident_outcomes_revoked_by_fkey | FOREIGN KEY | `FOREIGN KEY (revoked_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_order_item_incident_outcomes_solucao_check | CHECK | `CHECK (solucao = ANY (ARRAY['reposicao'::text, 'coleta'::text, 'credito'::text, 'reembolso'::text, 'sem_acao'::text]))` |  |  | sim |
| sicoob_order_item_incident_outcomes_valor_afetado_check | CHECK | `CHECK (valor_afetado >= 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| sicoob_item_incident_outcomes_order_idx | btree | order_id, order_item_id | não | sim | `ativo` | `CREATE INDEX sicoob_item_incident_outcomes_order_idx ON public.sicoob_order_item_incident_outcomes USING btree (order_id, order_item_id) WHERE ativo` |
| sicoob_item_incident_outcomes_uma_por_par | btree | incident_id, order_item_id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_item_incident_outcomes_uma_por_par ON public.sicoob_order_item_incident_outcomes USING btree (incident_id, order_item_id)` |
| sicoob_order_item_incident_outcomes_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_item_incident_outcomes_pkey ON public.sicoob_order_item_incident_outcomes USING btree (id)` |


## Policies (RLS)

### `sicoob_item_incident_outcomes_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `sicoob_current_actor_can_read_order(order_id)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
