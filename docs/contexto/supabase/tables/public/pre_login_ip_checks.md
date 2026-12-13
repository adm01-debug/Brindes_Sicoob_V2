# public.pre_login_ip_checks

> DOC-05: veredito do IP coletado pela edge pre-login-ip-check antes do signInWithPassword, consumido por password_verification_hook para rejeitar a emissao do token. Janela curta (ver password_verification_hook); limpeza por pg_cron abaixo.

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
| 2 | `email_normalizado` | `text` | não |  |  |  |
| 3 | `ip` | `text` | sim |  |  |  |
| 4 | `allowed` | `boolean` | não |  |  |  |
| 5 | `reason` | `text` | não |  |  |  |
| 6 | `checked_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pre_login_ip_checks_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_pre_login_ip_checks_email_checked_at | btree | email_normalizado, checked_at | não | sim |  | `CREATE INDEX idx_pre_login_ip_checks_email_checked_at ON public.pre_login_ip_checks USING btree (email_normalizado, checked_at DESC)` |
| pre_login_ip_checks_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pre_login_ip_checks_pkey ON public.pre_login_ip_checks USING btree (id)` |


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
