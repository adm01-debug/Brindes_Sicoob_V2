# public.coupon_redemptions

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
| 2 | `coupon_id` | `uuid` | não |  |  |  |
| 3 | `coupon_code` | `text` | não |  |  |  |
| 4 | `user_id` | `uuid` | sim |  |  |  |
| 5 | `quote_id` | `uuid` | sim |  |  |  |
| 6 | `order_id` | `uuid` | sim |  |  |  |
| 7 | `discount_amount` | `numeric(14,2)` | não | `0` |  |  |
| 8 | `purchase_amount` | `numeric(14,2)` | não | `0` |  |  |
| 9 | `source` | `text` | não | `'cart'::text` |  |  |
| 10 | `redeemed_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| coupon_redemptions_coupon_id_fkey | FOREIGN KEY | `FOREIGN KEY (coupon_id) REFERENCES coupons(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| coupon_redemptions_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| coupon_redemptions_source_check | CHECK | `CHECK (source = ANY (ARRAY['cart'::text, 'quote'::text, 'order'::text, 'manual'::text]))` |  |  | sim |
| coupon_redemptions_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| coupon_redemptions_code_idx | btree | coupon_code, redeemed_at | não | sim |  | `CREATE INDEX coupon_redemptions_code_idx ON public.coupon_redemptions USING btree (coupon_code, redeemed_at DESC)` |
| coupon_redemptions_coupon_idx | btree | coupon_id, redeemed_at | não | sim |  | `CREATE INDEX coupon_redemptions_coupon_idx ON public.coupon_redemptions USING btree (coupon_id, redeemed_at DESC)` |
| coupon_redemptions_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX coupon_redemptions_pkey ON public.coupon_redemptions USING btree (id)` |


## Policies (RLS)

### `coupon_redemptions_admin_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_supervisor_or_above(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |

### `coupon_redemptions_proprio_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(user_id = ( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
