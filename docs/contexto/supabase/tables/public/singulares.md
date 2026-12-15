# public.singulares

> LEGADO (vazia em 09/12/2026): a singular viva é public.cooperativas. Não gravar aqui; use /admin/estrutura-legada para reconciliar.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 3 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `name` | `text` | não |  |  |  |
| 3 | `code` | `text` | não |  |  |  |
| 4 | `address` | `text` | sim |  |  |  |
| 5 | `phone` | `text` | sim |  |  |  |
| 6 | `email` | `text` | sim |  |  |  |
| 7 | `is_active` | `boolean` | sim | `true` |  |  |
| 8 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 9 | `updated_at` | `timestamp with time zone` | sim | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| singulares_code_key | UNIQUE | `UNIQUE (code)` |  |  | sim |
| singulares_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| singulares_code_key | btree | code | sim | sim |  | `CREATE UNIQUE INDEX singulares_code_key ON public.singulares USING btree (code)` |
| singulares_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX singulares_pkey ON public.singulares USING btree (id)` |


## Policies (RLS)

### `legado_sem_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | public |
| USING | `false` |
| WITH CHECK |  |

### `legado_sem_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | public |
| USING | `false` |
| WITH CHECK |  |

### `legado_somente_leitura`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | public |
| USING |  |
| WITH CHECK | `false` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| set_updated_at_singulares | BEFORE | UPDATE | ROW | enabled | public.handle_updated_at |


## Grants

_nenhum_
