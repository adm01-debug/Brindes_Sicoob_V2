# public.industry_recommendation_products

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `recommendation_id` | `uuid` | não |  |  |  |
| 3 | `position` | `integer` | não | `0` |  |  |
| 4 | `name` | `text` | não |  |  |  |
| 5 | `category` | `text` | não | `''::text` |  |  |
| 6 | `price_from` | `numeric(12,2)` | não | `0` |  |  |
| 7 | `price_to` | `numeric(12,2)` | não | `0` |  |  |
| 8 | `reason` | `text` | não | `''::text` |  |  |
| 9 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| industry_recommendation_products_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| industry_recommendation_products_recommendation_id_fkey | FOREIGN KEY | `FOREIGN KEY (recommendation_id) REFERENCES industry_recommendations(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| industry_recommendation_products_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX industry_recommendation_products_pkey ON public.industry_recommendation_products USING btree (id)` |
| industry_recommendation_products_rec_idx | btree | recommendation_id, position | não | sim |  | `CREATE INDEX industry_recommendation_products_rec_idx ON public.industry_recommendation_products USING btree (recommendation_id, "position")` |


## Policies (RLS)

### `industry_rec_prods_escrita_admin`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_supervisor_or_above(( SELECT auth.uid() AS uid))` |
| WITH CHECK | `is_supervisor_or_above(( SELECT auth.uid() AS uid))` |

### `industry_rec_prods_leitura_autenticada`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `true` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
