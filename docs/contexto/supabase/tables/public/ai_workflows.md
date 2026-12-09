# public.ai_workflows

> ADM-31: definicao persistida dos fluxos do canvas "Workflows IA". A execucao e feita por execute_ai_workflow().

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
| 2 | `owner_id` | `uuid` | não |  |  |  |
| 3 | `name` | `text` | não |  |  |  |
| 4 | `description` | `text` | não | `''::text` |  |  |
| 5 | `steps` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 6 | `status` | `text` | não | `'draft'::text` |  |  |
| 7 | `last_run_at` | `timestamp with time zone` | sim |  |  |  |
| 8 | `last_run_status` | `text` | sim |  |  |  |
| 9 | `last_run_summary` | `jsonb` | sim |  |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ai_workflows_description_check | CHECK | `CHECK (length(description) <= 2000)` |  |  | sim |
| ai_workflows_last_run_status_check | CHECK | `CHECK (last_run_status = ANY (ARRAY['success'::text, 'error'::text, 'partial'::text]))` |  |  | sim |
| ai_workflows_name_check | CHECK | `CHECK (length(btrim(name)) >= 1 AND length(btrim(name)) <= 200)` |  |  | sim |
| ai_workflows_owner_id_fkey | FOREIGN KEY | `FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| ai_workflows_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| ai_workflows_status_check | CHECK | `CHECK (status = ANY (ARRAY['draft'::text, 'active'::text, 'paused'::text]))` |  |  | sim |
| ai_workflows_steps_check | CHECK | `CHECK (jsonb_typeof(steps) = 'array'::text)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ai_workflows_owner_idx | btree | owner_id, updated_at | não | sim |  | `CREATE INDEX ai_workflows_owner_idx ON public.ai_workflows USING btree (owner_id, updated_at DESC)` |
| ai_workflows_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ai_workflows_pkey ON public.ai_workflows USING btree (id)` |


## Policies (RLS)

### `ai_workflows_atualizacao_propria`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((owner_id = ( SELECT auth.uid() AS uid)) OR is_supervisor_or_above(( SELECT auth.uid() AS uid)))` |
| WITH CHECK | `((owner_id = ( SELECT auth.uid() AS uid)) OR is_supervisor_or_above(( SELECT auth.uid() AS uid)))` |

### `ai_workflows_escrita_propria`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(owner_id = ( SELECT auth.uid() AS uid))` |

### `ai_workflows_exclusao_propria`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((owner_id = ( SELECT auth.uid() AS uid)) OR is_supervisor_or_above(( SELECT auth.uid() AS uid)))` |
| WITH CHECK |  |

### `ai_workflows_leitura_propria`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((owner_id = ( SELECT auth.uid() AS uid)) OR is_supervisor_or_above(( SELECT auth.uid() AS uid)))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| ai_workflows_touch | BEFORE | UPDATE | ROW | enabled | public.touch_ai_workflow |


## Grants

_nenhum_
