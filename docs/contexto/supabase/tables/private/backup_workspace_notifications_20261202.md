# private._backup_workspace_notifications_20261202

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
| 1 | `id` | `uuid` | sim |  |  |  |
| 2 | `user_id` | `uuid` | sim |  |  |  |
| 3 | `title` | `text` | sim |  |  |  |
| 4 | `message` | `text` | sim |  |  |  |
| 5 | `type` | `text` | sim |  |  |  |
| 6 | `category` | `text` | sim |  |  |  |
| 7 | `is_read` | `boolean` | sim |  |  |  |
| 8 | `action_url` | `text` | sim |  |  |  |
| 9 | `metadata` | `jsonb` | sim |  |  |  |
| 10 | `created_at` | `timestamp with time zone` | sim |  |  |  |
| 11 | `recencia` | `bigint` | sim |  |  |  |


## Constraints

_nenhum_


## Índices

_nenhum_


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

_nenhum_
