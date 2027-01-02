# public.sicoob_order_receipts

> SIC-131: conferencia de recebimento de pedido avulso, com comprovante inspecionado.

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
| 2 | `order_id` | `uuid` | não |  |  |  |
| 3 | `idempotency_key` | `uuid` | não |  |  |  |
| 4 | `document_id` | `uuid` | não |  |  |  |
| 5 | `proof_path` | `text` | não |  |  |  |
| 6 | `notes` | `text` | sim |  |  |  |
| 7 | `received_by` | `uuid` | não |  |  |  |
| 8 | `received_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sicoob_order_receipts_document_id_fkey | FOREIGN KEY | `FOREIGN KEY (document_id) REFERENCES sicoob_document_registry(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| sicoob_order_receipts_document_id_key | UNIQUE | `UNIQUE (document_id)` |  |  | sim |
| sicoob_order_receipts_idempotency_key_key | UNIQUE | `UNIQUE (idempotency_key)` |  |  | sim |
| sicoob_order_receipts_notes_check | CHECK | `CHECK (notes IS NULL OR char_length(notes) <= 2000)` |  |  | sim |
| sicoob_order_receipts_order_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_id) REFERENCES sicoob_orders(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| sicoob_order_receipts_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sicoob_order_receipts_proof_path | CHECK | `CHECK (proof_path ~~ (order_id::text \|\| '/delivery/%'::text))` |  |  | sim |
| sicoob_order_receipts_received_by_fkey | FOREIGN KEY | `FOREIGN KEY (received_by) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.sicoob_order_receipt_items | sicoob_order_receipt_items_receipt_id_fkey | receipt_id | RESTRICT |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| sicoob_order_receipts_document_id_key | btree | document_id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_receipts_document_id_key ON public.sicoob_order_receipts USING btree (document_id)` |
| sicoob_order_receipts_idempotency_key_key | btree | idempotency_key | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_receipts_idempotency_key_key ON public.sicoob_order_receipts USING btree (idempotency_key)` |
| sicoob_order_receipts_order_idx | btree | order_id, received_at | não | sim |  | `CREATE INDEX sicoob_order_receipts_order_idx ON public.sicoob_order_receipts USING btree (order_id, received_at DESC)` |
| sicoob_order_receipts_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_receipts_pkey ON public.sicoob_order_receipts USING btree (id)` |
| sicoob_order_receipts_received_by_idx | btree | received_by | não | sim |  | `CREATE INDEX sicoob_order_receipts_received_by_idx ON public.sicoob_order_receipts USING btree (received_by)` |


## Policies (RLS)

### `sicoob_order_receipts_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `sicoob_current_actor_can_read_order(order_id)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
