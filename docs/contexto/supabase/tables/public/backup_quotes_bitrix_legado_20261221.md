# public._backup_quotes_bitrix_legado_20261221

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
| 2 | `bitrix_deal_id` | `text` | sim |  |  |  |
| 3 | `bitrix_quote_id` | `text` | sim |  |  |  |
| 4 | `synced_to_bitrix` | `boolean` | sim |  |  |  |
| 5 | `synced_at` | `timestamp with time zone` | sim |  |  |  |
| 6 | `bitrix_sync_status` | `text` | sim |  |  |  |
| 7 | `bitrix_sync_attempts` | `integer` | sim |  |  |  |
| 8 | `bitrix_sync_last_error` | `text` | sim |  |  |  |
| 9 | `bitrix_sync_next_retry_at` | `timestamp with time zone` | sim |  |  |  |
| 10 | `backup_at` | `timestamp with time zone` | sim |  |  |  |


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
