# public.sicoob_brand_competences

> Quem detém a competência de marca (marketing) por cooperativa. NULL em cooperative_id = competência global (ex.: marketing central). Escrita só via RPC grant/revoke_sicoob_brand_competence.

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
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `cooperative_id` | `uuid` | sim |  |  |  |
| 4 | `granted_by` | `uuid` | não |  |  |  |
| 5 | `granted_at` | `timestamp with time zone` | não | `now()` |  |  |
| 6 | `revoked_at` | `timestamp with time zone` | sim |  |  |  |
| 7 | `revoked_by` | `uuid` | sim |  |  |  |
| 8 | `revocation_reason` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sicoob_brand_competence_revocation_complete | CHECK | `CHECK (revoked_at IS NULL AND revoked_by IS NULL AND revocation_reason IS NULL OR revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND length(btrim(revocation_reason)) >= 10)` |  |  | sim |
| sicoob_brand_competences_cooperative_id_fkey | FOREIGN KEY | `FOREIGN KEY (cooperative_id) REFERENCES cooperativas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sicoob_brand_competences_granted_by_fkey | FOREIGN KEY | `FOREIGN KEY (granted_by) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |
| sicoob_brand_competences_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sicoob_brand_competences_revoked_by_fkey | FOREIGN KEY | `FOREIGN KEY (revoked_by) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |
| sicoob_brand_competences_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_sicoob_brand_competence_cooperative | btree | cooperative_id | não | sim | `(revoked_at IS NULL)` | `CREATE INDEX idx_sicoob_brand_competence_cooperative ON public.sicoob_brand_competences USING btree (cooperative_id) WHERE (revoked_at IS NULL)` |
| sicoob_brand_competences_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sicoob_brand_competences_pkey ON public.sicoob_brand_competences USING btree (id)` |
| ux_sicoob_brand_competence_active | btree | user_id, cooperative_id | sim | sim | `(revoked_at IS NULL)` | `CREATE UNIQUE INDEX ux_sicoob_brand_competence_active ON public.sicoob_brand_competences USING btree (user_id, cooperative_id) NULLS NOT DISTINCT WHERE (revoked_at IS NULL)` |


## Policies (RLS)

### `sicoob_brand_competences_read`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1    FROM user_roles ur   WHERE ((ur.user_id = ( SELECT auth.uid() AS uid)) AND ((ur.role)::text = ANY (ARRAY['admin'::text, 'dev'::text, 'supervisor'::text]))))))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
