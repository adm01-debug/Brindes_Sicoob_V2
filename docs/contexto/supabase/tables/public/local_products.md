# public.local_products

> Base local de produtos importados por planilha em /admin/cadastros (decisao do dono, 24/12/2026). Nao substitui o catalogo mestre externo, que segue somente leitura.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `sku` | `text` | não |  |  |  |
| 3 | `name` | `text` | não |  |  |  |
| 4 | `sale_price` | `numeric` | não | `0` |  |  |
| 5 | `cost_price` | `numeric` | sim |  |  |  |
| 6 | `supplier_id` | `text` | sim |  |  |  |
| 7 | `supplier_name` | `text` | sim |  |  |  |
| 8 | `category_id` | `text` | sim |  |  |  |
| 9 | `category_name` | `text` | sim |  |  |  |
| 10 | `description` | `text` | sim |  |  |  |
| 11 | `brand` | `text` | sim |  |  |  |
| 12 | `model` | `text` | sim |  |  |  |
| 13 | `weight_grams` | `numeric` | sim |  |  |  |
| 14 | `colors` | `text[]` | não | `'{}'::text[]` |  |  |
| 15 | `materials` | `text[]` | não | `'{}'::text[]` |  |  |
| 16 | `images` | `text[]` | não | `'{}'::text[]` |  |  |
| 17 | `primary_image_url` | `text` | sim |  |  |  |
| 18 | `stock_quantity` | `integer` | não | `0` |  |  |
| 19 | `min_quantity` | `integer` | não | `1` |  |  |
| 20 | `is_active` | `boolean` | não | `true` |  |  |
| 21 | `price_updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 22 | `created_by` | `uuid` | sim | `auth.uid()` |  |  |
| 23 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 24 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| local_products_cost_price_check | CHECK | `CHECK (cost_price IS NULL OR cost_price >= 0::numeric)` |  |  | sim |
| local_products_min_quantity_check | CHECK | `CHECK (min_quantity >= 1)` |  |  | sim |
| local_products_name_check | CHECK | `CHECK (length(btrim(name)) >= 1 AND length(btrim(name)) <= 300)` |  |  | sim |
| local_products_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| local_products_sale_price_check | CHECK | `CHECK (sale_price >= 0::numeric)` |  |  | sim |
| local_products_sku_check | CHECK | `CHECK (length(btrim(sku)) >= 1 AND length(btrim(sku)) <= 50)` |  |  | sim |
| local_products_sku_key | UNIQUE | `UNIQUE (sku)` |  |  | sim |
| local_products_stock_quantity_check | CHECK | `CHECK (stock_quantity >= 0)` |  |  | sim |
| local_products_weight_grams_check | CHECK | `CHECK (weight_grams IS NULL OR weight_grams >= 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_local_products_created_at | btree | created_at | não | sim |  | `CREATE INDEX idx_local_products_created_at ON public.local_products USING btree (created_at DESC)` |
| idx_local_products_name_ativos | btree | name | não | sim | `is_active` | `CREATE INDEX idx_local_products_name_ativos ON public.local_products USING btree (name) WHERE is_active` |
| local_products_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX local_products_pkey ON public.local_products USING btree (id)` |
| local_products_sku_key | btree | sku | sim | sim |  | `CREATE UNIQUE INDEX local_products_sku_key ON public.local_products USING btree (sku)` |


## Policies (RLS)

### `local_products_delete_supervisor`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_supervisor_or_above(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |

### `local_products_insert_supervisor`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(is_supervisor_or_above(( SELECT auth.uid() AS uid)) AND (created_by = ( SELECT auth.uid() AS uid)))` |

### `local_products_select_supervisor`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_supervisor_or_above(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |

### `local_products_update_supervisor`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_supervisor_or_above(( SELECT auth.uid() AS uid))` |
| WITH CHECK | `is_supervisor_or_above(( SELECT auth.uid() AS uid))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_local_products_updated_at | BEFORE | UPDATE | ROW | enabled | public.set_local_products_updated_at |


## Grants

_nenhum_
