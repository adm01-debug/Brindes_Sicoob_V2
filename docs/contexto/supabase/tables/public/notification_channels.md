# public.notification_channels

> Catálogo de canais de entrega (kill switch global). Linha ausente = canal ativo. Leitura/escrita só is_admin(); config sem segredo (CHECK).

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
| 2 | `name` | `text` | não |  |  |  |
| 3 | `provider_name` | `text` | não |  |  | Provedor do canal: resend (email), webpush (push), zapp_web_v2 (whatsapp), twilio (sms, sem entrega). |
| 4 | `is_active` | `boolean` | sim | `true` |  |  |
| 5 | `config` | `jsonb` | sim | `'{}'::jsonb` |  |  |
| 6 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| notification_channels_config_check | CHECK | `CHECK (jsonb_typeof(config) = 'object'::text AND config::text !~* '"[a-z0-9_-]*(apikey\|api[_-]?key\|authorization\|password\|secret\|token\|bearer\|cookie\|service[_-]?role\|webhook)[a-z0-9_-]*"\s*:'::text AND config::text !~ 'eyJ[A-Za-z0-9_-]{10,}[.][A-Za-z0-9_-]{10,}'::text)` |  |  | sim |
| notification_channels_name_check | CHECK | `CHECK (name = ANY (ARRAY['email'::text, 'push'::text, 'whatsapp'::text, 'sms'::text]))` |  |  | sim |
| notification_channels_name_key | UNIQUE | `UNIQUE (name)` |  |  | sim |
| notification_channels_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| notification_channels_provider_check | CHECK | `CHECK (name = 'email'::text AND provider_name = 'resend'::text OR name = 'push'::text AND provider_name = 'webpush'::text OR name = 'whatsapp'::text AND provider_name = 'zapp_web_v2'::text OR name = 'sms'::text AND provider_name = 'twilio'::text)` |  |  | sim |
| notification_channels_so_com_entrega_check | CHECK | `CHECK ((name = ANY (ARRAY['email'::text, 'push'::text, 'whatsapp'::text])) OR is_active IS NOT TRUE)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| notification_channels_name_key | btree | name | sim | sim |  | `CREATE UNIQUE INDEX notification_channels_name_key ON public.notification_channels USING btree (name)` |
| notification_channels_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX notification_channels_pkey ON public.notification_channels USING btree (id)` |


## Policies (RLS)

### `sicoob_merged_143d8c13e3c1540b_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated, service_role |
| USING | `(pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND is_admin(( SELECT auth.uid() AS uid)))` |
| WITH CHECK | `(pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND is_admin(( SELECT auth.uid() AS uid)))` |

### `sicoob_merged_3fcf5acd83273d07_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated, service_role |
| USING | `is_admin(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |

### `sicoob_merged_745e5f5111ce2137_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated, service_role |
| USING | `(pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND is_admin(( SELECT auth.uid() AS uid)))` |
| WITH CHECK |  |

### `sicoob_merged_a75e4110b0d1ce7d_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated, service_role |
| USING |  |
| WITH CHECK | `(pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND is_admin(( SELECT auth.uid() AS uid)))` |


## Triggers

_nenhum_


## Grants

_nenhum_
