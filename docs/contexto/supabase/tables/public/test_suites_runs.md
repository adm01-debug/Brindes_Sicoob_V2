# public.test_suites_runs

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
| 2 | `test_type` | `text` | não |  |  |  |
| 3 | `results` | `jsonb` | não |  |  |  |
| 4 | `metadata` | `jsonb` | sim |  |  |  |
| 5 | `executed_at` | `timestamp with time zone` | sim | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| test_suites_runs_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_test_suites_runs_tipo_executado | btree | test_type, executed_at | não | sim |  | `CREATE INDEX idx_test_suites_runs_tipo_executado ON public.test_suites_runs USING btree (test_type, executed_at DESC)` |
| test_suites_runs_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX test_suites_runs_pkey ON public.test_suites_runs USING btree (id)` |


## Policies (RLS)

### `Telemetry viewers can read test suite runs`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `can_view_telemetry()` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
