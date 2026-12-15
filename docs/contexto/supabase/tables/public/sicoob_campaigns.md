# public.sicoob_campaigns

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `cooperativa_id` | `uuid` | não |  |  |  |
| 3 | `pa_id` | `uuid` | sim |  |  |  |
| 4 | `cost_center_id` | `uuid` | sim |  |  |  |
| 5 | `responsavel_id` | `uuid` | sim |  |  |  |
| 6 | `nome` | `text` | não |  |  |  |
| 7 | `objetivo` | `text` | sim |  |  |  |
| 8 | `publico_alvo` | `text` | sim |  |  |  |
| 9 | `data_evento` | `date` | não |  |  |  |
| 10 | `data_limite_recebimento` | `date` | sim |  |  |  |
| 11 | `verba_total` | `numeric(14,2)` | não | `0` |  |  |
| 12 | `prazo_preparo_dias` | `integer` | sim |  |  |  |
| 13 | `status` | `text` | não | `'rascunho'::text` |  |  |
| 14 | `created_by` | `uuid` | sim |  |  |  |
| 15 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 16 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sicoob_campaigns_cooperativa_id_fkey | FOREIGN KEY | `FOREIGN KEY (cooperativa_id) REFERENCES cooperativas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_campaigns_cost_center_id_fkey | FOREIGN KEY | `FOREIGN KEY (cost_center_id) REFERENCES cost_centers(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_campaigns_created_by_fkey | FOREIGN KEY | `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_campaigns_limite_antes_evento | CHECK | `CHECK (data_limite_recebimento IS NULL OR data_limite_recebimento <= data_evento)` |  |  | sim |
| sicoob_campaigns_nome_check | CHECK | `CHECK (char_length(btrim(nome)) >= 3 AND char_length(btrim(nome)) <= 200)` |  |  | sim |
| sicoob_campaigns_objetivo_check | CHECK | `CHECK (objetivo IS NULL OR char_length(objetivo) <= 2000)` |  |  | sim |
| sicoob_campaigns_pa_id_fkey | FOREIGN KEY | `FOREIGN KEY (pa_id) REFERENCES postos_atendimento(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_campaigns_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sicoob_campaigns_prazo_preparo_dias_check | CHECK | `CHECK (prazo_preparo_dias IS NULL OR prazo_preparo_dias > 0)` |  |  | sim |
| sicoob_campaigns_publico_alvo_check | CHECK | `CHECK (publico_alvo IS NULL OR char_length(publico_alvo) <= 2000)` |  |  | sim |
| sicoob_campaigns_responsavel_id_fkey | FOREIGN KEY | `FOREIGN KEY (responsavel_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_campaigns_status_check | CHECK | `CHECK (status = ANY (ARRAY['rascunho'::text, 'ativa'::text, 'encerrada'::text, 'cancelada'::text]))` |  |  | sim |
| sicoob_campaigns_verba_total_check | CHECK | `CHECK (verba_total >= 0::numeric)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.quotes | quotes_campaign_id_fkey | campaign_id | SET NULL |
| public.sicoob_orders | sicoob_orders_campaign_id_fkey | campaign_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| sicoob_campaigns_ativas_idx | btree | status | não | sim | `(status = ANY (ARRAY['rascunho'::text, 'ativa'::text]))` | `CREATE INDEX sicoob_campaigns_ativas_idx ON public.sicoob_campaigns USING btree (status) WHERE (status = ANY (ARRAY['rascunho'::text, 'ativa'::text]))` |
| sicoob_campaigns_coop_idx | btree | cooperativa_id, data_evento | não | sim |  | `CREATE INDEX sicoob_campaigns_coop_idx ON public.sicoob_campaigns USING btree (cooperativa_id, data_evento DESC)` |
| sicoob_campaigns_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_campaigns_pkey ON public.sicoob_campaigns USING btree (id)` |


## Policies (RLS)

### `sicoob_campaigns_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `user_can_access_cooperativa(cooperativa_id)` |
| WITH CHECK |  |

### `sicoob_campaigns_write`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(is_admin(( SELECT auth.uid() AS uid)) OR ((is_gestor_compras() OR user_is_comprador_singular()) AND user_can_access_cooperativa(cooperativa_id)))` |
| WITH CHECK | `(is_admin(( SELECT auth.uid() AS uid)) OR ((is_gestor_compras() OR user_is_comprador_singular()) AND user_can_access_cooperativa(cooperativa_id)))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| sicoob_campaigns_before_update | BEFORE | UPDATE | ROW | enabled | public.sicoob_campaigns_touch_updated_at |


## Grants

_nenhum_
