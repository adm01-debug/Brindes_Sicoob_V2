# public.seller_bitrix_map

> EDG-12: vinculo e-mail do vendedor -> ID numerico do responsavel no Bitrix24, usado por sync-quote-bitrix (payload.seller_id). Leitura/escrita por can_manage_connections() em /admin/conexoes; a edge le com service_role.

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
| 1 | `email` | `text` | não |  |  |  |
| 2 | `bitrix_seller_id` | `integer` | não |  |  |  |
| 3 | `ativo` | `boolean` | não | `true` |  |  |
| 4 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 5 | `updated_by` | `uuid` | sim |  |  |  |
| 6 | `color_hex` | `text` | sim |  |  | EDG-12: cor (hex, ex: #1E90FF) do vendedor; sync-quote-bitrix manda como payload.seller_color para o n8n aplicar no responsavel no Bitrix24. NULL = sem cor definida, payload nao inclui o campo. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| seller_bitrix_map_bitrix_seller_id_check | CHECK | `CHECK (bitrix_seller_id > 0)` |  |  | sim |
| seller_bitrix_map_color_hex_check | CHECK | `CHECK (color_hex IS NULL OR color_hex ~ '^#[0-9A-Fa-f]{6}$'::text)` |  |  | sim |
| seller_bitrix_map_email_check | CHECK | `CHECK (email = lower(btrim(email)) AND length(email) >= 5 AND length(email) <= 254 AND POSITION(('@'::text) IN (email)) > 1)` |  |  | sim |
| seller_bitrix_map_pkey | PRIMARY KEY | `PRIMARY KEY (email)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| seller_bitrix_map_pkey | btree | email | sim | sim |  | `CREATE UNIQUE INDEX seller_bitrix_map_pkey ON public.seller_bitrix_map USING btree (email)` |


## Policies (RLS)

### `seller_bitrix_map_delete_conexoes`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `can_manage_connections(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |

### `seller_bitrix_map_insert_conexoes`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(can_manage_connections(( SELECT auth.uid() AS uid)) AND (NOT (updated_by IS DISTINCT FROM ( SELECT auth.uid() AS uid))))` |

### `seller_bitrix_map_select_conexoes`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `can_manage_connections(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |

### `seller_bitrix_map_update_conexoes`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `can_manage_connections(( SELECT auth.uid() AS uid))` |
| WITH CHECK | `(can_manage_connections(( SELECT auth.uid() AS uid)) AND (NOT (updated_by IS DISTINCT FROM ( SELECT auth.uid() AS uid))))` |


## Triggers

_nenhum_


## Grants

_nenhum_
