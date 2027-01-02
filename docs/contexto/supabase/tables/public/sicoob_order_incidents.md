# public.sicoob_order_incidents

> PLB-27: ocorrencia de avaria, falta, troca, atraso ou divergencia em pedido Sicoob, com protocolo e solucao.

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
| 3 | `order_item_id` | `uuid` | sim |  |  |  |
| 4 | `protocol` | `text` | sim |  |  |  |
| 5 | `categoria` | `text` | não |  |  |  |
| 6 | `status` | `text` | não | `'aberta'::text` |  |  |
| 7 | `descricao` | `text` | não |  |  |  |
| 8 | `evidencias` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 9 | `solucao` | `text` | sim |  |  |  |
| 10 | `solucao_detalhe` | `text` | sim |  |  |  |
| 11 | `aberto_por` | `uuid` | sim |  |  |  |
| 12 | `resolvido_por` | `uuid` | sim |  |  |  |
| 13 | `resolvido_em` | `timestamp with time zone` | sim |  |  |  |
| 14 | `discordancia_motivo` | `text` | sim |  |  |  |
| 15 | `reaberto_em` | `timestamp with time zone` | sim |  |  |  |
| 16 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 17 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sicoob_order_incidents_aberto_por_fkey | FOREIGN KEY | `FOREIGN KEY (aberto_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_order_incidents_categoria_check | CHECK | `CHECK (categoria = ANY (ARRAY['avaria'::text, 'falta'::text, 'troca'::text, 'atraso'::text, 'divergencia'::text]))` |  |  | sim |
| sicoob_order_incidents_descricao_check | CHECK | `CHECK (char_length(btrim(descricao)) >= 10 AND char_length(btrim(descricao)) <= 4000)` |  |  | sim |
| sicoob_order_incidents_evidencias_check | CHECK | `CHECK (jsonb_typeof(evidencias) = 'array'::text AND jsonb_array_length(evidencias) <= 5)` |  |  | sim |
| sicoob_order_incidents_order_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_id) REFERENCES sicoob_orders(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_order_incidents_order_item_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_item_id) REFERENCES sicoob_order_items(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_order_incidents_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sicoob_order_incidents_protocol_key | UNIQUE | `UNIQUE (protocol)` |  |  | sim |
| sicoob_order_incidents_resolvido_por_fkey | FOREIGN KEY | `FOREIGN KEY (resolvido_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_order_incidents_solucao_check | CHECK | `CHECK (solucao IS NULL OR (solucao = ANY (ARRAY['reposicao'::text, 'coleta'::text, 'credito'::text, 'reembolso'::text, 'sem_acao'::text])))` |  |  | sim |
| sicoob_order_incidents_status_check | CHECK | `CHECK (status = ANY (ARRAY['aberta'::text, 'em_analise'::text, 'aguardando_cooperado'::text, 'resolvida'::text, 'recusada'::text, 'reaberta'::text]))` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.sicoob_order_incident_events | sicoob_order_incident_events_incident_id_fkey | incident_id | CASCADE |
| public.sicoob_order_item_incident_outcomes | sicoob_order_item_incident_outcomes_incident_id_fkey | incident_id | CASCADE |
| public.sicoob_order_receipt_items | sicoob_order_receipt_items_damaged_incident_id_fkey | damaged_incident_id | SET NULL |
| public.sicoob_order_receipt_items | sicoob_order_receipt_items_missing_incident_id_fkey | missing_incident_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| sicoob_order_incidents_abertas_idx | btree | status | não | sim | `(status = ANY (ARRAY['aberta'::text, 'em_analise'::text, 'aguardando_cooperado'::text, 'reaberta'::text]))` | `CREATE INDEX sicoob_order_incidents_abertas_idx ON public.sicoob_order_incidents USING btree (status) WHERE (status = ANY (ARRAY['aberta'::text, 'em_analise'::text, 'aguardando_cooperado'::text, 'reaberta'::text]))` |
| sicoob_order_incidents_order_idx | btree | order_id, created_at | não | sim |  | `CREATE INDEX sicoob_order_incidents_order_idx ON public.sicoob_order_incidents USING btree (order_id, created_at DESC)` |
| sicoob_order_incidents_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_incidents_pkey ON public.sicoob_order_incidents USING btree (id)` |
| sicoob_order_incidents_protocol_key | btree | protocol | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_incidents_protocol_key ON public.sicoob_order_incidents USING btree (protocol)` |


## Policies (RLS)

### `sicoob_order_incidents_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `sicoob_current_actor_can_read_order(order_id)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| sicoob_order_incidents_before_write | BEFORE | INSERT OR UPDATE | ROW | enabled | public.sicoob_order_incident_before_write |


## Grants

_nenhum_
