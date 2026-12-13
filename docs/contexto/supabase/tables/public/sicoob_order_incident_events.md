# public.sicoob_order_incident_events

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
| 2 | `incident_id` | `uuid` | não |  |  |  |
| 3 | `from_status` | `text` | sim |  |  |  |
| 4 | `to_status` | `text` | não |  |  |  |
| 5 | `solucao` | `text` | sim |  |  |  |
| 6 | `note` | `text` | sim |  |  |  |
| 7 | `actor_id` | `uuid` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sicoob_order_incident_events_actor_id_fkey | FOREIGN KEY | `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| sicoob_order_incident_events_incident_id_fkey | FOREIGN KEY | `FOREIGN KEY (incident_id) REFERENCES sicoob_order_incidents(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_order_incident_events_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| sicoob_order_incident_events_incident_idx | btree | incident_id, created_at | não | sim |  | `CREATE INDEX sicoob_order_incident_events_incident_idx ON public.sicoob_order_incident_events USING btree (incident_id, created_at)` |
| sicoob_order_incident_events_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_order_incident_events_pkey ON public.sicoob_order_incident_events USING btree (id)` |


## Policies (RLS)

### `sicoob_order_incident_events_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM sicoob_order_incidents i   WHERE ((i.id = sicoob_order_incident_events.incident_id) AND sicoob_current_actor_can_read_order(i.order_id))))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
