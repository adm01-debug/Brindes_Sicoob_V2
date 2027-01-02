# public.quote_number_counters

> DB-10: contador anual de numero de orcamento. Uma linha por ano; o UPDATE ... RETURNING tranca a linha e serializa os INSERTs concorrentes.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `year` | `integer` | não |  |  |  |
| 2 | `last_number` | `integer` | não | `10000` |  |  |
| 3 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| quote_number_counters_pkey | PRIMARY KEY | `PRIMARY KEY (year)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| quote_number_counters_pkey | btree | year | sim | sim |  | `CREATE UNIQUE INDEX quote_number_counters_pkey ON public.quote_number_counters USING btree (year)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

_nenhum_
