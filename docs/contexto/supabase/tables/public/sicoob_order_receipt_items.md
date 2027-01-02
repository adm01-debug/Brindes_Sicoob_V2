# public.sicoob_order_receipt_items

> SIC-131: quantidades recebidas, avariadas e faltantes por item, com a ocorrencia aberta para cada divergencia.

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
| 1 | `receipt_id` | `uuid` | não |  |  |  |
| 2 | `order_id` | `uuid` | não |  |  |  |
| 3 | `order_item_id` | `uuid` | não |  |  |  |
| 4 | `received_quantity` | `integer` | não | `0` |  |  |
| 5 | `damaged_quantity` | `integer` | não | `0` |  |  |
| 6 | `missing_quantity` | `integer` | não | `0` |  |  |
| 7 | `damaged_incident_id` | `uuid` | sim |  |  |  |
| 8 | `missing_incident_id` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sicoob_order_receipt_items_check | CHECK | `CHECK ((received_quantity + damaged_quantity + missing_quantity) > 0)` |  |  | sim |
| sicoob_order_receipt_items_damaged_incident_id_fkey | FOREIGN KEY | `FOREIGN KEY (damaged_incident_id) REFERENCES sicoob_order_incidents(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_order_receipt_items_damaged_quantity_check | CHECK | `CHECK (damaged_quantity >= 0)` |  |  | sim |
| sicoob_order_receipt_items_missing_incident_id_fkey | FOREIGN KEY | `FOREIGN KEY (missing_incident_id) REFERENCES sicoob_order_incidents(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_order_receipt_items_missing_quantity_check | CHECK | `CHECK (missing_quantity >= 0)` |  |  | sim |
| sicoob_order_receipt_items_order_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_id) REFERENCES sicoob_orders(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| sicoob_order_receipt_items_order_item_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_item_id) REFERENCES sicoob_order_items(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| sicoob_order_receipt_items_pkey | PRIMARY KEY | `PRIMARY KEY (receipt_id, order_item_id)` |  |  | sim |
| sicoob_order_receipt_items_receipt_id_fkey | FOREIGN KEY | `FOREIGN KEY (receipt_id) REFERENCES sicoob_order_receipts(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| sicoob_order_receipt_items_received_quantity_check | CHECK | `CHECK (received_quantity >= 0)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| sicoob_order_receipt_items_damaged_incident_idx | btree | damaged_incident_id | não | sim |  | `CREATE INDEX sicoob_order_receipt_items_damaged_incident_idx ON public.sicoob_order_receipt_items USING btree (damaged_incident_id)` |
| sicoob_order_receipt_items_item_idx | btree | order_item_id | não | sim |  | `CREATE INDEX sicoob_order_receipt_items_item_idx ON public.sicoob_order_receipt_items USING btree (order_item_id)` |
| sicoob_order_receipt_items_missing_incident_idx | btree | missing_incident_id | não | sim |  | `CREATE INDEX sicoob_order_receipt_items_missing_incident_idx ON public.sicoob_order_receipt_items USING btree (missing_incident_id)` |
| sicoob_order_receipt_items_order_idx | btree | order_id, order_item_id | não | sim |  | `CREATE INDEX sicoob_order_receipt_items_order_idx ON public.sicoob_order_receipt_items USING btree (order_id, order_item_id)` |
| sicoob_order_receipt_items_pkey | btree | receipt_id, order_item_id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_receipt_items_pkey ON public.sicoob_order_receipt_items USING btree (receipt_id, order_item_id)` |


## Policies (RLS)

### `sicoob_order_receipt_items_select`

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
