# public.audit_evidence

> PLA-X02: matriz de evidencias tecnicas exibida em /admin/auditoria/evidencias. Cada linha aponta arquivo real do repo e criterio de aceite verificavel.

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
| 2 | `feature` | `text` | não |  |  |  |
| 3 | `category` | `text` | não |  |  |  |
| 4 | `evidence_path` | `text` | não |  |  |  |
| 5 | `evidence_snippet` | `text` | não |  |  |  |
| 6 | `acceptance_criterion` | `text` | não |  |  |  |
| 7 | `priority` | `text` | não | `'P2'::text` |  |  |
| 8 | `status` | `text` | não | `'pendente'::text` |  |  |
| 9 | `reviewed_by` | `uuid` | sim |  |  |  |
| 10 | `reviewed_at` | `timestamp with time zone` | sim |  |  |  |
| 11 | `notes` | `text` | sim |  |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| audit_evidence_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| audit_evidence_priority_check | CHECK | `CHECK (priority = ANY (ARRAY['P0'::text, 'P1'::text, 'P2'::text, 'P3'::text]))` |  |  | sim |
| audit_evidence_reviewed_by_fkey | FOREIGN KEY | `FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| audit_evidence_reviewed_check | CHECK | `CHECK (status <> 'validado'::text OR reviewed_at IS NOT NULL)` |  |  | sim |
| audit_evidence_status_check | CHECK | `CHECK (status = ANY (ARRAY['validado'::text, 'pendente'::text, 'descartado'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| audit_evidence_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX audit_evidence_pkey ON public.audit_evidence USING btree (id)` |
| idx_audit_evidence_status_priority | btree | status, priority | não | sim |  | `CREATE INDEX idx_audit_evidence_status_priority ON public.audit_evidence USING btree (status, priority)` |


## Policies (RLS)

### `audit_evidence_read_authenticated`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `true` |
| WITH CHECK |  |

### `audit_evidence_write_admin`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_audit_evidence_updated_at | BEFORE | INSERT OR UPDATE | ROW | enabled | public.touch_audit_evidence_updated_at |


## Grants

_nenhum_
