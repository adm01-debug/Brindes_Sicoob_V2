# public.sicoob_order_item_destinations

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
| 2 | `order_item_id` | `uuid` | não |  |  |  |
| 3 | `pa_id` | `uuid` | não |  |  |  |
| 4 | `destination_name` | `text` | não |  |  |  |
| 5 | `address_snapshot` | `jsonb` | não |  |  |  |
| 6 | `quantity` | `integer` | não |  |  |  |
| 7 | `required_date` | `date` | sim |  |  |  |
| 8 | `restrictions` | `text` | sim |  |  |  |
| 9 | `created_by` | `uuid` | sim |  |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sicoob_order_item_destinations_address_snapshot_check | CHECK | `CHECK (jsonb_typeof(address_snapshot) = 'object'::text)` |  |  | sim |
| sicoob_order_item_destinations_created_by_fkey | FOREIGN KEY | `FOREIGN KEY (created_by) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |
| sicoob_order_item_destinations_destination_name_check | CHECK | `CHECK (length(TRIM(BOTH FROM destination_name)) > 0)` |  |  | sim |
| sicoob_order_item_destinations_order_item_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_item_id) REFERENCES sicoob_order_items(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_order_item_destinations_pa_id_fkey | FOREIGN KEY | `FOREIGN KEY (pa_id) REFERENCES postos_atendimento(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| sicoob_order_item_destinations_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sicoob_order_item_destinations_quantity_check | CHECK | `CHECK (quantity > 0)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_sicoob_order_item_destinations_item | btree | order_item_id | não | sim |  | `CREATE INDEX idx_sicoob_order_item_destinations_item ON public.sicoob_order_item_destinations USING btree (order_item_id)` |
| idx_sicoob_order_item_destinations_pa | btree | pa_id | não | sim |  | `CREATE INDEX idx_sicoob_order_item_destinations_pa ON public.sicoob_order_item_destinations USING btree (pa_id)` |
| sicoob_order_item_destinations_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_item_destinations_pkey ON public.sicoob_order_item_destinations USING btree (id)` |


## Policies (RLS)

### `sicoob_order_item_destinations_read`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM (sicoob_order_items oi      JOIN sicoob_orders o ON ((o.id = oi.order_id)))   WHERE (oi.id = sicoob_order_item_destinations.order_item_id)))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
