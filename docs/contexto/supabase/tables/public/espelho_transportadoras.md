# public.espelho_transportadoras

> DAT-01: copia somente leitura de Singu V2 companies(is_carrier) + carriers. Alimenta a estimativa de frete.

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
| 1 | `source_id` | `uuid` | não |  |  |  |
| 2 | `company_id` | `uuid` | não |  |  |  |
| 3 | `carrier_id` | `uuid` | sim |  |  |  |
| 4 | `razao_social` | `text` | sim |  |  |  |
| 5 | `nome_fantasia` | `text` | sim |  |  |  |
| 6 | `nome_crm` | `text` | sim |  |  |  |
| 7 | `cnpj` | `text` | sim |  |  |  |
| 8 | `website` | `text` | sim |  |  |  |
| 9 | `status` | `text` | sim |  |  |  |
| 10 | `logo_url` | `text` | sim |  |  |  |
| 11 | `tipo_transporte` | `text` | sim |  |  |  |
| 12 | `estados_atendidos` | `text[]` | sim |  |  |  |
| 13 | `cidades_atendidas` | `text[]` | sim |  |  |  |
| 14 | `prazo_por_trecho` | `jsonb` | sim |  |  |  |
| 15 | `tipo_frete` | `text` | sim |  |  |  |
| 16 | `tabela_frete` | `jsonb` | sim |  |  |  |
| 17 | `transportadora_validada` | `boolean` | sim |  |  |  |
| 18 | `homologado` | `boolean` | sim |  |  |  |
| 19 | `score_geral` | `numeric` | sim |  |  |  |
| 20 | `ativo` | `boolean` | não | `true` |  |  |
| 21 | `source_hash` | `text` | sim |  |  |  |
| 22 | `synced_at` | `timestamp with time zone` | não | `now()` |  |  |
| 23 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 24 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| espelho_transportadoras_pkey | PRIMARY KEY | `PRIMARY KEY (source_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| espelho_transportadoras_pkey | btree | source_id | sim | sim |  | `CREATE UNIQUE INDEX espelho_transportadoras_pkey ON public.espelho_transportadoras USING btree (source_id)` |
| idx_espelho_transportadoras_ativo | btree | ativo, razao_social | não | sim |  | `CREATE INDEX idx_espelho_transportadoras_ativo ON public.espelho_transportadoras USING btree (ativo, razao_social)` |
| idx_espelho_transportadoras_uf | gin | estados_atendidos | não | sim |  | `CREATE INDEX idx_espelho_transportadoras_uf ON public.espelho_transportadoras USING gin (estados_atendidos)` |


## Policies (RLS)

### `leitura_autenticada`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `true` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

_nenhum_
