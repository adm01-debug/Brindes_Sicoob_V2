# public.notification_templates

> Textos de notificação editáveis por sistema/evento/canal. Linha ausente ou inválida = texto padrão do código (fallback obrigatório). Escrita só is_admin().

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
| 2 | `system` | `text` | não |  |  |  |
| 3 | `event_type` | `text` | não |  |  |  |
| 4 | `channel` | `text` | não |  |  |  |
| 5 | `title_template` | `text` | não |  |  |  |
| 6 | `message_template` | `text` | não |  |  |  |
| 7 | `variables` | `text[]` | sim |  |  |  |
| 8 | `default_priority` | `integer` | sim | `1` |  |  |
| 9 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 10 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `updated_by` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| notification_templates_channel_check | CHECK | `CHECK (channel = ANY (ARRAY['app'::text, 'email'::text, 'whatsapp'::text, 'push'::text, 'sms'::text]))` |  |  | sim |
| notification_templates_chave_check | CHECK | `CHECK (system ~ '^[a-z][a-z0-9_]{1,63}$'::text AND event_type ~ '^[a-z][a-z0-9_]{1,63}$'::text)` |  |  | sim |
| notification_templates_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| notification_templates_tamanho_check | CHECK | `CHECK (char_length(title_template) >= 1 AND char_length(title_template) <= 500 AND char_length(message_template) >= 1 AND char_length(message_template) <= 5000)` |  |  | sim |
| notification_templates_updated_by_fkey | FOREIGN KEY | `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| unique_template | UNIQUE | `UNIQUE (system, event_type, channel)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| notification_templates_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX notification_templates_pkey ON public.notification_templates USING btree (id)` |
| unique_template | btree | system, event_type, channel | sim | sim |  | `CREATE UNIQUE INDEX unique_template ON public.notification_templates USING btree (system, event_type, channel)` |


## Policies (RLS)

### `Admins criam modelos de notificacao`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `is_admin(( SELECT auth.uid() AS uid))` |

### `Admins editam modelos de notificacao`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_admin(( SELECT auth.uid() AS uid))` |
| WITH CHECK | `is_admin(( SELECT auth.uid() AS uid))` |

### `Admins leem modelos de notificacao`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_admin(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |

### `Admins removem modelos de notificacao`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_admin(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_notification_templates_before_write | BEFORE | INSERT OR UPDATE | ROW | enabled | public.notification_templates_before_write |


## Grants

_nenhum_
