# public._backup_bitrix_clients_20261221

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
| 1 | `id` | `uuid` | sim |  |  |  |
| 2 | `bitrix_id` | `text` | sim |  |  |  |
| 3 | `name` | `text` | sim |  |  |  |
| 4 | `ramo` | `text` | sim |  |  |  |
| 5 | `nicho` | `text` | sim |  |  |  |
| 6 | `primary_color_name` | `text` | sim |  |  |  |
| 7 | `primary_color_hex` | `text` | sim |  |  |  |
| 8 | `email` | `text` | sim |  |  |  |
| 9 | `phone` | `text` | sim |  |  |  |
| 10 | `address` | `text` | sim |  |  |  |
| 11 | `logo_url` | `text` | sim |  |  |  |
| 12 | `total_spent` | `numeric(12,2)` | sim |  |  |  |
| 13 | `last_purchase_date` | `timestamp with time zone` | sim |  |  |  |
| 14 | `synced_at` | `timestamp with time zone` | sim |  |  |  |
| 15 | `created_at` | `timestamp with time zone` | sim |  |  |  |
| 16 | `updated_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

_nenhum_


## Índices

_nenhum_


## Policies (RLS)

### `deny_non_service_role`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | public |
| USING | `false` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
