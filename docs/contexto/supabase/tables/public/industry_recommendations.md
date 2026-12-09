# public.industry_recommendations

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
| 2 | `ramo` | `text` | não |  |  |  |
| 3 | `aliases` | `text[]` | não | `'{}'::text[]` |  |  |
| 4 | `categories` | `text[]` | não | `'{}'::text[]` |  |  |
| 5 | `rationale` | `text` | não | `''::text` |  |  |
| 6 | `is_fallback` | `boolean` | não | `false` |  |  |
| 7 | `is_active` | `boolean` | não | `true` |  |  |
| 8 | `updated_by` | `uuid` | sim |  |  |  |
| 9 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| industry_recommendations_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| industry_recommendations_ramo_unico | UNIQUE | `UNIQUE (ramo)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.industry_recommendation_products | industry_recommendation_products_recommendation_id_fkey | recommendation_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| industry_recommendations_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX industry_recommendations_pkey ON public.industry_recommendations USING btree (id)` |
| industry_recommendations_ramo_unico | btree | ramo | sim | sim |  | `CREATE UNIQUE INDEX industry_recommendations_ramo_unico ON public.industry_recommendations USING btree (ramo)` |
| industry_recommendations_um_fallback | btree | is_fallback | sim | sim | `is_fallback` | `CREATE UNIQUE INDEX industry_recommendations_um_fallback ON public.industry_recommendations USING btree (is_fallback) WHERE is_fallback` |


## Policies (RLS)

### `industry_recs_escrita_admin`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_supervisor_or_above(( SELECT auth.uid() AS uid))` |
| WITH CHECK | `is_supervisor_or_above(( SELECT auth.uid() AS uid))` |

### `industry_recs_leitura_autenticada`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(is_active OR is_fallback)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_industry_recommendations_updated_at | BEFORE | UPDATE | ROW | enabled | public.set_updated_at_industry_recommendations |


## Grants

_nenhum_
