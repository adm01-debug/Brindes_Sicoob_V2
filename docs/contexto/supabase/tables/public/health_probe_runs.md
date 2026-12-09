# public.health_probe_runs

> EDG-45: uma linha por verificacao de disponibilidade do portal. Alimentada por probe_sicoob_portal_health() a cada 5 minutos.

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
| 1 | `id` | `bigint` | não | `nextval('health_probe_runs_id_seq'::regclass)` |  |  |
| 2 | `target` | `text` | não |  |  |  |
| 3 | `status_code` | `integer` | sim |  |  |  |
| 4 | `latency_ms` | `integer` | sim |  |  |  |
| 5 | `ok` | `boolean` | não |  |  |  |
| 6 | `error_message` | `text` | sim |  |  |  |
| 7 | `probed_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| health_probe_runs_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| health_probe_runs_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX health_probe_runs_pkey ON public.health_probe_runs USING btree (id)` |
| idx_health_probe_runs_probed_at | btree | probed_at | não | sim |  | `CREATE INDEX idx_health_probe_runs_probed_at ON public.health_probe_runs USING btree (probed_at DESC)` |


## Policies (RLS)

### `health_probe_runs_read_admin`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
