# public.pa_budget_adjustments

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
| 2 | `pa_budget_id` | `uuid` | não |  |  |  |
| 3 | `pa_id` | `uuid` | não |  |  |  |
| 4 | `ano` | `integer` | não |  |  |  |
| 5 | `mes` | `integer` | não |  |  |  |
| 6 | `campo` | `text` | não |  |  |  |
| 7 | `valor_anterior` | `numeric(14,2)` | sim |  |  |  |
| 8 | `valor_novo` | `numeric(14,2)` | sim |  |  |  |
| 9 | `actor_id` | `uuid` | sim |  |  |  |
| 10 | `observacoes` | `text` | sim |  |  |  |
| 11 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pa_budget_adjustments_actor_id_fkey | FOREIGN KEY | `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| pa_budget_adjustments_campo_valido | CHECK | `CHECK (campo = ANY (ARRAY['verba_total'::text, 'limite_alcada'::text, 'observacoes'::text, 'criacao'::text]))` |  |  | sim |
| pa_budget_adjustments_mudou | CHECK | `CHECK (campo <> 'criacao'::text OR valor_novo IS NOT NULL OR valor_anterior IS NULL)` |  |  | sim |
| pa_budget_adjustments_pa_budget_id_fkey | FOREIGN KEY | `FOREIGN KEY (pa_budget_id) REFERENCES pa_budgets(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| pa_budget_adjustments_pa_id_fkey | FOREIGN KEY | `FOREIGN KEY (pa_id) REFERENCES postos_atendimento(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| pa_budget_adjustments_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_pba_budget | btree | pa_budget_id, created_at | não | sim |  | `CREATE INDEX idx_pba_budget ON public.pa_budget_adjustments USING btree (pa_budget_id, created_at DESC)` |
| idx_pba_pa_competencia | btree | pa_id, ano, mes | não | sim |  | `CREATE INDEX idx_pba_pa_competencia ON public.pa_budget_adjustments USING btree (pa_id, ano, mes)` |
| pa_budget_adjustments_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pa_budget_adjustments_pkey ON public.pa_budget_adjustments USING btree (id)` |


## Policies (RLS)

### `pa_budget_adjustments_anon_deny`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | anon |
| USING | `false` |
| WITH CHECK | `false` |

### `pa_budget_adjustments_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM pa_budgets b   WHERE (b.id = pa_budget_adjustments.pa_budget_id)))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
