# public.sicoob_order_comments

> PLB-40: comentarios do pedido Sicoob. Leitura e escrita herdam o escopo da RLS de sicoob_orders pelo EXISTS; o INSERT tambem exige author_id = auth.uid().

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 5 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `order_id` | `uuid` | não |  |  |  |
| 3 | `parent_id` | `uuid` | sim |  |  |  |
| 4 | `author_id` | `uuid` | não |  |  |  |
| 5 | `author_role` | `text` | sim |  |  |  |
| 6 | `content` | `text` | não |  |  |  |
| 7 | `attachments` | `jsonb` | sim | `'[]'::jsonb` |  |  |
| 8 | `read_by` | `jsonb` | sim | `'[]'::jsonb` |  |  |
| 9 | `is_internal` | `boolean` | não | `false` |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `edited_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sicoob_order_comments_author_id_fkey | FOREIGN KEY | `FOREIGN KEY (author_id) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |
| sicoob_order_comments_content_check | CHECK | `CHECK (length(content) > 0 AND length(content) <= 4000)` |  |  | sim |
| sicoob_order_comments_order_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_id) REFERENCES sicoob_orders(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_order_comments_parent_id_fkey | FOREIGN KEY | `FOREIGN KEY (parent_id) REFERENCES sicoob_order_comments(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_order_comments_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.sicoob_order_comments | sicoob_order_comments_parent_id_fkey | parent_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_sicoob_order_comments_author | btree | author_id | não | sim |  | `CREATE INDEX idx_sicoob_order_comments_author ON public.sicoob_order_comments USING btree (author_id)` |
| idx_sicoob_order_comments_order | btree | order_id, created_at | não | sim |  | `CREATE INDEX idx_sicoob_order_comments_order ON public.sicoob_order_comments USING btree (order_id, created_at)` |
| sicoob_order_comments_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_comments_pkey ON public.sicoob_order_comments USING btree (id)` |


## Policies (RLS)

### `sicoob_comments_delete_self_or_admin`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((author_id = ( SELECT auth.uid() AS uid)) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'dev'::app_role))` |
| WITH CHECK |  |

### `sicoob_comments_deny_anon`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | anon |
| USING | `false` |
| WITH CHECK | `false` |

### `sicoob_comments_insert_in_order_scope`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `((author_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1    FROM sicoob_orders o   WHERE (o.id = sicoob_order_comments.order_id))))` |

### `sicoob_comments_select_in_order_scope`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM sicoob_orders o   WHERE (o.id = sicoob_order_comments.order_id)))` |
| WITH CHECK |  |

### `sicoob_comments_update_self`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(author_id = ( SELECT auth.uid() AS uid))` |
| WITH CHECK | `(author_id = ( SELECT auth.uid() AS uid))` |


## Triggers

_nenhum_


## Grants

_nenhum_
