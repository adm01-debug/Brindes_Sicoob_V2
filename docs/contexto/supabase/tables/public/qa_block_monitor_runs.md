# public.qa_block_monitor_runs

> QA-62/PLC-35: uma linha por verificacao do qa-block-monitor (cron ou botao Verificar agora). blocks = [{type, count?, message}] com type ERROR_SPIKE, RLS_VIOLATION ou TELEMETRY_OFFLINE. Escrita so por service_role; leitura por can_view_telemetry().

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
| 2 | `ran_at` | `timestamp with time zone` | não | `now()` |  |  |
| 3 | `trigger` | `text` | não |  |  |  |
| 4 | `triggered_by` | `uuid` | sim |  |  |  |
| 5 | `blocks` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 6 | `blocks_count` | `integer` | não | `0` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| qa_block_monitor_runs_blocks_check | CHECK | `CHECK (jsonb_typeof(blocks) = 'array'::text)` |  |  | sim |
| qa_block_monitor_runs_blocks_count_check | CHECK | `CHECK (blocks_count >= 0)` |  |  | sim |
| qa_block_monitor_runs_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| qa_block_monitor_runs_trigger_check | CHECK | `CHECK (trigger = ANY (ARRAY['cron'::text, 'manual'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_qa_block_monitor_runs_ran_at | btree | ran_at | não | sim |  | `CREATE INDEX idx_qa_block_monitor_runs_ran_at ON public.qa_block_monitor_runs USING btree (ran_at DESC)` |
| qa_block_monitor_runs_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX qa_block_monitor_runs_pkey ON public.qa_block_monitor_runs USING btree (id)` |


## Policies (RLS)

### `qa_block_monitor_runs_select_telemetry`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `can_view_telemetry(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
