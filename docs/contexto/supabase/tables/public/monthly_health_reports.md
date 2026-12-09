# public.monthly_health_reports

> DOC-34: um ciclo por mes do relatorio de saude enviado a gestao. `period` unico garante um e-mail por mes; `sent_at` nulo = gravado e nao entregue.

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
| 2 | `period` | `text` | não |  |  |  |
| 3 | `status` | `text` | não |  |  |  |
| 4 | `metrics` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 5 | `recipients` | `text[]` | não | `'{}'::text[]` |  |  |
| 6 | `generated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 7 | `sent_at` | `timestamp with time zone` | sim |  |  |  |
| 8 | `provider_message_id` | `text` | sim |  |  |  |
| 9 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| monthly_health_reports_period_format | CHECK | `CHECK (period ~ '^[0-9]{4}-[0-9]{2}$'::text)` |  |  | sim |
| monthly_health_reports_period_unique | UNIQUE | `UNIQUE (period)` |  |  | sim |
| monthly_health_reports_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| monthly_health_reports_status_check | CHECK | `CHECK (status = ANY (ARRAY['Healthy'::text, 'Degraded'::text, 'Critical'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_monthly_health_reports_period_desc | btree | period | não | sim |  | `CREATE INDEX idx_monthly_health_reports_period_desc ON public.monthly_health_reports USING btree (period DESC)` |
| monthly_health_reports_period_unique | btree | period | sim | sim |  | `CREATE UNIQUE INDEX monthly_health_reports_period_unique ON public.monthly_health_reports USING btree (period)` |
| monthly_health_reports_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX monthly_health_reports_pkey ON public.monthly_health_reports USING btree (id)` |


## Policies (RLS)

### `monthly_health_reports_admin_read`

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
