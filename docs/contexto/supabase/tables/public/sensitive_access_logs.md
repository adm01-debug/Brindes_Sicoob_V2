# public.sensitive_access_logs

> DB-26: trilha de acesso a dado pessoal (LGPD art. 37). Append-only; escrita só pela RPC consultar_dado_pessoal.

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
| 2 | `user_id` | `uuid` | sim |  |  |  |
| 3 | `table_name` | `text` | não |  |  |  |
| 4 | `record_id` | `uuid` | sim |  |  |  |
| 5 | `columns_accessed` | `text[]` | sim |  |  |  |
| 6 | `access_time` | `timestamp with time zone` | sim | `now()` |  |  |
| 7 | `client_ip` | `text` | sim |  |  |  |
| 8 | `user_email` | `text` | sim |  |  |  |
| 9 | `user_agent` | `text` | sim |  |  |  |
| 10 | `purpose` | `text` | não | `'operacao'::text` |  | DB-26: finalidade declarada do acesso (LGPD art. 37, principio da finalidade). |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sensitive_access_logs_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sensitive_access_logs_purpose_check | CHECK | `CHECK (purpose = ANY (ARRAY['operacao'::text, 'suporte'::text, 'auditoria'::text, 'exportacao'::text]))` |  |  | sim |
| sensitive_access_logs_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_fk_sensitive_access_logs_user_id_fkey | btree | user_id | não | sim |  | `CREATE INDEX idx_fk_sensitive_access_logs_user_id_fkey ON public.sensitive_access_logs USING btree (user_id)` |
| idx_sensitive_access_logs_access_time | btree | access_time | não | sim |  | `CREATE INDEX idx_sensitive_access_logs_access_time ON public.sensitive_access_logs USING btree (access_time DESC)` |
| idx_sensitive_access_logs_table_time | btree | table_name, access_time | não | sim |  | `CREATE INDEX idx_sensitive_access_logs_table_time ON public.sensitive_access_logs USING btree (table_name, access_time DESC)` |
| idx_sensitive_access_logs_user_time | btree | user_id, access_time | não | sim |  | `CREATE INDEX idx_sensitive_access_logs_user_time ON public.sensitive_access_logs USING btree (user_id, access_time DESC)` |
| sensitive_access_logs_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sensitive_access_logs_pkey ON public.sensitive_access_logs USING btree (id)` |


## Policies (RLS)

### `Only security admins can view access logs`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK |  |

### `sensitive_access_logs_leitura_auditor`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'dev'::app_role))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
