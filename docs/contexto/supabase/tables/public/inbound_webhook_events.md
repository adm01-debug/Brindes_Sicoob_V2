# public.inbound_webhook_events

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
| 2 | `endpoint_id` | `uuid` | não |  |  |  |
| 3 | `event_type` | `text` | sim |  |  |  |
| 4 | `payload` | `jsonb` | sim |  |  |  |
| 5 | `signature_valid` | `boolean` | não | `false` |  |  |
| 6 | `processed` | `boolean` | não | `false` |  |  |
| 7 | `error` | `text` | sim |  |  |  |
| 8 | `source_ip` | `text` | sim |  |  |  |
| 9 | `received_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `handler` | `text` | sim |  |  |  |
| 11 | `handler_status` | `text` | sim |  |  |  |
| 12 | `handler_attempts` | `integer` | não | `0` |  |  |
| 13 | `handler_next_attempt_at` | `timestamp with time zone` | não | `now()` |  |  |
| 14 | `handler_leased_until` | `timestamp with time zone` | sim |  |  |  |
| 15 | `handler_error` | `text` | sim |  |  |  |
| 16 | `handler_processed_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| inbound_webhook_events_endpoint_id_fkey | FOREIGN KEY | `FOREIGN KEY (endpoint_id) REFERENCES inbound_webhook_endpoints(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| inbound_webhook_events_handler_attempts_check | CHECK | `CHECK (handler_attempts >= 0)` |  |  | sim |
| inbound_webhook_events_handler_status_check | CHECK | `CHECK (handler_status IS NULL OR (handler_status = ANY (ARRAY['pending'::text, 'handled'::text, 'skipped'::text, 'failed'::text])))` |  |  | sim |
| inbound_webhook_events_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_inbound_events_endpoint_time | btree | endpoint_id, received_at | não | sim |  | `CREATE INDEX idx_inbound_events_endpoint_time ON public.inbound_webhook_events USING btree (endpoint_id, received_at DESC)` |
| idx_inbound_webhook_events_handler_queue | btree | handler_next_attempt_at | não | sim | `(handler_status = ANY (ARRAY['pending'::text, 'failed'::text]))` | `CREATE INDEX idx_inbound_webhook_events_handler_queue ON public.inbound_webhook_events USING btree (handler_next_attempt_at) WHERE (handler_status = ANY (ARRAY['pending'::text, 'failed'::text]))` |
| inbound_webhook_events_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX inbound_webhook_events_pkey ON public.inbound_webhook_events USING btree (id)` |


## Policies (RLS)

### `Admins delete inbound_webhook_events`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated, service_role |
| USING | `is_admin(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |

### `Admins read inbound_webhook_events`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated, service_role |
| USING | `is_admin(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_inbound_webhook_events_handler_status | BEFORE | INSERT OR UPDATE | ROW | enabled | public.inbound_webhook_events_status_do_handler |


## Grants

_nenhum_
