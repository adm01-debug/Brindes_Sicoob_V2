# public.webhook_configs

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
| 2 | `user_id` | `uuid` | sim |  |  |  |
| 3 | `system` | `text` | não |  |  |  |
| 4 | `name` | `text` | não |  |  |  |
| 5 | `url` | `text` | não |  |  |  |
| 6 | `secret` | `text` | sim |  |  | LEGADO, texto puro, sem leitura nem escrita pela API. Não usar: o segredo vive em integration_credentials e é referenciado por secret_ref. |
| 7 | `events` | `text[]` | não |  |  |  |
| 8 | `is_active` | `boolean` | sim | `true` |  |  |
| 9 | `max_retries` | `integer` | sim | `3` |  |  |
| 10 | `retry_delay_seconds` | `integer` | sim | `60` |  |  |
| 11 | `last_triggered_at` | `timestamp with time zone` | sim |  |  |  |
| 12 | `total_calls` | `integer` | sim | `0` |  |  |
| 13 | `failed_calls` | `integer` | sim | `0` |  |  |
| 14 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 15 | `secret_ref` | `text` | sim |  |  | Nome da credencial (OUTBOUND_WEBHOOK_SECRET_*) em integration_credentials/ambiente da edge usada para assinar a entrega (X-Signature-256). |
| 16 | `consecutive_failures` | `integer` | não | `0` |  |  |
| 17 | `auto_disabled_at` | `timestamp with time zone` | sim |  |  |  |
| 18 | `auto_disabled_reason` | `text` | sim |  |  |  |
| 19 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| webhook_configs_events_nao_vazio | CHECK | `CHECK (cardinality(events) >= 1 AND cardinality(events) <= 100)` |  |  | sim |
| webhook_configs_max_retries_faixa | CHECK | `CHECK (max_retries >= 0 AND max_retries <= 10)` |  |  | sim |
| webhook_configs_nomes_validos | CHECK | `CHECK (char_length(btrim(name)) >= 1 AND char_length(btrim(name)) <= 120 AND char_length(btrim(system)) >= 1 AND char_length(btrim(system)) <= 40)` |  |  | sim |
| webhook_configs_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| webhook_configs_retry_delay_faixa | CHECK | `CHECK (retry_delay_seconds >= 10 AND retry_delay_seconds <= 3600)` |  |  | sim |
| webhook_configs_secret_ref_formato | CHECK | `CHECK (secret_ref IS NULL OR secret_ref ~ '^OUTBOUND_WEBHOOK_SECRET_[A-Z0-9_]{1,40}$'::text)` |  |  | sim |
| webhook_configs_url_https | CHECK | `CHECK (url ~ '^https://[^[:space:]]+$'::text AND char_length(url) <= 2048)` |  |  | sim |
| webhook_configs_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.webhook_logs | webhook_logs_webhook_id_fkey | webhook_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_fk_webhook_configs_user_id_fkey | btree | user_id | não | sim |  | `CREATE INDEX idx_fk_webhook_configs_user_id_fkey ON public.webhook_configs USING btree (user_id)` |
| webhook_configs_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX webhook_configs_pkey ON public.webhook_configs USING btree (id)` |


## Policies (RLS)

### `webhook_configs_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `( SELECT can_manage_connections() AS can_manage_connections)` |
| WITH CHECK |  |

### `webhook_configs_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(( SELECT can_manage_connections() AS can_manage_connections) AND ((user_id IS NULL) OR (user_id = ( SELECT auth.uid() AS uid))))` |

### `webhook_configs_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `( SELECT can_view_connections() AS can_view_connections)` |
| WITH CHECK |  |

### `webhook_configs_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `( SELECT can_manage_connections() AS can_manage_connections)` |
| WITH CHECK | `( SELECT can_manage_connections() AS can_manage_connections)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_webhook_configs_limite | BEFORE | INSERT | ROW | enabled | public.webhook_configs_limite_de_destinos |
| trg_webhook_configs_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

_nenhum_
