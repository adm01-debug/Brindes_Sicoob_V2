# public.crm_deals

> CRM nativo (substitui os negocios do Bitrix24): um negocio por orcamento (quote_id unico), criado/atualizado por sync_quote_to_crm ou pelo painel /admin/conexoes (aba CRM).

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
| 2 | `quote_id` | `uuid` | sim |  |  |  |
| 3 | `title` | `text` | não |  |  |  |
| 4 | `company_id` | `text` | sim |  |  |  |
| 5 | `company_name` | `text` | sim |  |  |  |
| 6 | `value` | `numeric` | não | `0` |  |  |
| 7 | `currency` | `text` | não | `'BRL'::text` |  |  |
| 8 | `stage` | `text` | não | `'novo'::text` |  |  |
| 9 | `close_date` | `date` | sim |  |  |  |
| 10 | `comments` | `text` | sim |  |  |  |
| 11 | `seller_email` | `text` | sim |  |  |  |
| 12 | `seller_user_id` | `uuid` | sim |  |  |  |
| 13 | `seller_color` | `text` | sim |  |  |  |
| 14 | `products` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 15 | `freight` | `jsonb` | sim |  |  |  |
| 16 | `discount_percent` | `numeric` | sim |  |  |  |
| 17 | `created_by` | `uuid` | sim | `auth.uid()` |  |  |
| 18 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 19 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| crm_deals_company_id_check | CHECK | `CHECK (company_id IS NULL OR length(btrim(company_id)) >= 1 AND length(btrim(company_id)) <= 120)` |  |  | sim |
| crm_deals_currency_check | CHECK | `CHECK (currency ~ '^[A-Z]{3}$'::text)` |  |  | sim |
| crm_deals_discount_percent_check | CHECK | `CHECK (discount_percent IS NULL OR discount_percent >= 0::numeric AND discount_percent <= 100::numeric)` |  |  | sim |
| crm_deals_freight_check | CHECK | `CHECK (freight IS NULL OR jsonb_typeof(freight) = 'object'::text)` |  |  | sim |
| crm_deals_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| crm_deals_products_check | CHECK | `CHECK (jsonb_typeof(products) = 'array'::text)` |  |  | sim |
| crm_deals_quote_id_fkey | FOREIGN KEY | `FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| crm_deals_quote_id_key | UNIQUE | `UNIQUE (quote_id)` |  |  | sim |
| crm_deals_seller_color_check | CHECK | `CHECK (seller_color IS NULL OR seller_color ~ '^#[0-9A-Fa-f]{6}$'::text)` |  |  | sim |
| crm_deals_seller_email_check | CHECK | `CHECK (seller_email IS NULL OR seller_email = lower(btrim(seller_email)))` |  |  | sim |
| crm_deals_seller_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (seller_user_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| crm_deals_stage_check | CHECK | `CHECK (stage = ANY (ARRAY['novo'::text, 'em_negociacao'::text, 'proposta_enviada'::text, 'ganho'::text, 'perdido'::text]))` |  |  | sim |
| crm_deals_title_check | CHECK | `CHECK (length(btrim(title)) >= 1 AND length(btrim(title)) <= 200)` |  |  | sim |
| crm_deals_value_check | CHECK | `CHECK (value >= 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| crm_deals_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX crm_deals_pkey ON public.crm_deals USING btree (id)` |
| crm_deals_quote_id_key | btree | quote_id | sim | sim |  | `CREATE UNIQUE INDEX crm_deals_quote_id_key ON public.crm_deals USING btree (quote_id)` |
| idx_crm_deals_created_at | btree | created_at | não | sim |  | `CREATE INDEX idx_crm_deals_created_at ON public.crm_deals USING btree (created_at DESC)` |
| idx_crm_deals_seller_user | btree | seller_user_id | não | sim | `(seller_user_id IS NOT NULL)` | `CREATE INDEX idx_crm_deals_seller_user ON public.crm_deals USING btree (seller_user_id) WHERE (seller_user_id IS NOT NULL)` |


## Policies (RLS)

### `crm_deals_delete_conexoes`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `can_manage_connections(( SELECT auth.uid() AS uid))` |
| WITH CHECK |  |

### `crm_deals_insert_conexoes`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(can_manage_connections(( SELECT auth.uid() AS uid)) AND (created_by = ( SELECT auth.uid() AS uid)))` |

### `crm_deals_select_escopo`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(can_manage_connections(( SELECT auth.uid() AS uid)) OR (seller_user_id = ( SELECT auth.uid() AS uid)) OR (created_by = ( SELECT auth.uid() AS uid)))` |
| WITH CHECK |  |

### `crm_deals_update_conexoes`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `can_manage_connections(( SELECT auth.uid() AS uid))` |
| WITH CHECK | `can_manage_connections(( SELECT auth.uid() AS uid))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_crm_deals_updated_at | BEFORE | UPDATE | ROW | enabled | public.set_crm_deals_updated_at |


## Grants

_nenhum_
