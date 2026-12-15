# public.quote_approval_evidence_key_rotations

> DB-12: histórico de rotação da chave HMAC que assina a evidência de aceite. A chave ativa é a única com is_active em quote_approval_evidence_keys.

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
| 2 | `key_id` | `uuid` | não |  |  |  |
| 3 | `vault_secret_name` | `text` | não |  |  |  |
| 4 | `rotated_by` | `uuid` | sim |  |  |  |
| 5 | `rotated_at` | `timestamp with time zone` | não | `clock_timestamp()` |  |  |
| 6 | `origem` | `text` | não |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| quote_approval_evidence_key_rotations_key_id_fkey | FOREIGN KEY | `FOREIGN KEY (key_id) REFERENCES quote_approval_evidence_keys(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| quote_approval_evidence_key_rotations_origem_check | CHECK | `CHECK ((origem = ANY (ARRAY['manual'::text, 'cron'::text])) AND (origem = 'manual'::text AND rotated_by IS NOT NULL OR origem = 'cron'::text))` |  |  | sim |
| quote_approval_evidence_key_rotations_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| quote_approval_evidence_key_rotations_rotated_by_fkey | FOREIGN KEY | `FOREIGN KEY (rotated_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| quote_approval_evidence_key_rotations_key_idx | btree | key_id, rotated_at | não | sim |  | `CREATE INDEX quote_approval_evidence_key_rotations_key_idx ON public.quote_approval_evidence_key_rotations USING btree (key_id, rotated_at DESC)` |
| quote_approval_evidence_key_rotations_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX quote_approval_evidence_key_rotations_pkey ON public.quote_approval_evidence_key_rotations USING btree (id)` |


## Policies (RLS)

### `deny_non_service_role`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | public |
| USING | `false` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
