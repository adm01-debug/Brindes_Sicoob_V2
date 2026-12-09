# public.user_passkeys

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
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `credential_id` | `text` | não |  |  |  |
| 4 | `public_key` | `text` | não |  |  |  |
| 5 | `counter` | `bigint` | não | `0` |  |  |
| 6 | `device_name` | `text` | sim |  |  |  |
| 7 | `transports` | `text[]` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `last_used_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| user_passkeys_credential_id_key | UNIQUE | `UNIQUE (credential_id)` |  |  | sim |
| user_passkeys_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| user_passkeys_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_user_passkeys_user_id | btree | user_id | não | sim |  | `CREATE INDEX idx_user_passkeys_user_id ON public.user_passkeys USING btree (user_id)` |
| user_passkeys_credential_id_key | btree | credential_id | sim | sim |  | `CREATE UNIQUE INDEX user_passkeys_credential_id_key ON public.user_passkeys USING btree (credential_id)` |
| user_passkeys_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX user_passkeys_pkey ON public.user_passkeys USING btree (id)` |


## Policies (RLS)

### `Users can delete their own passkeys`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(( SELECT auth.uid() AS uid) = user_id)` |
| WITH CHECK |  |

### `Users can view their own passkeys`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(( SELECT auth.uid() AS uid) = user_id)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
