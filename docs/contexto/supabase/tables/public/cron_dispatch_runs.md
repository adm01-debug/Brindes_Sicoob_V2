# public.cron_dispatch_runs

> Uma linha por disparo HTTP assincrono feito por cron via pg_net. O resultado e materializado por collect_cron_dispatch_results(), porque net.http_post devolve request_id e nao status HTTP.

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
| 2 | `dispatcher` | `text` | não |  |  |  |
| 3 | `target` | `text` | não |  |  |  |
| 4 | `request_id` | `bigint` | não |  |  |  |
| 5 | `state` | `text` | não | `'queued'::text` |  |  |
| 6 | `status_code` | `integer` | sim |  |  |  |
| 7 | `error_message` | `text` | sim |  |  |  |
| 8 | `requested_at` | `timestamp with time zone` | não | `clock_timestamp()` |  |  |
| 9 | `completed_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| cron_dispatch_runs_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| cron_dispatch_runs_state_check | CHECK | `CHECK (state = ANY (ARRAY['queued'::text, 'succeeded'::text, 'failed'::text, 'timed_out'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| cron_dispatch_runs_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX cron_dispatch_runs_pkey ON public.cron_dispatch_runs USING btree (id)` |
| idx_cron_dispatch_runs_queued_request | btree | request_id, requested_at | não | sim | `(state = 'queued'::text)` | `CREATE INDEX idx_cron_dispatch_runs_queued_request ON public.cron_dispatch_runs USING btree (request_id, requested_at DESC) WHERE (state = 'queued'::text)` |
| idx_cron_dispatch_runs_state | btree | state, requested_at | não | sim |  | `CREATE INDEX idx_cron_dispatch_runs_state ON public.cron_dispatch_runs USING btree (state, requested_at)` |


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
