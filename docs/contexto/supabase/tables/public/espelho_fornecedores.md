# public.espelho_fornecedores

> DAT-01: copia somente leitura de Singu V2 companies(is_supplier) + suppliers. Dono continua sendo o Singu.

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
| 3 | `supplier_id` | `uuid` | sim |  |  |  |
| 4 | `razao_social` | `text` | sim |  |  |  |
| 5 | `nome_fantasia` | `text` | sim |  |  |  |
| 6 | `nome_crm` | `text` | sim |  |  |  |
| 7 | `cnpj` | `text` | sim |  |  |  |
| 8 | `inscricao_estadual` | `text` | sim |  |  |  |
| 9 | `website` | `text` | sim |  |  |  |
| 10 | `status` | `text` | sim |  |  |  |
| 11 | `logo_url` | `text` | sim |  |  |  |
| 12 | `categoria` | `text` | sim |  |  |  |
| 13 | `tipo_fornecedor` | `text` | sim |  |  |  |
| 14 | `produtos` | `text[]` | sim |  |  |  |
| 15 | `servicos` | `text[]` | sim |  |  |  |
| 16 | `perfil_preco` | `text` | sim |  |  |  |
| 17 | `prazo_entrega_medio` | `numeric` | sim |  |  |  |
| 18 | `pedido_minimo` | `numeric` | sim |  |  |  |
| 19 | `forma_pagamento` | `text` | sim |  |  |  |
| 20 | `prazo_pagamento` | `text` | sim |  |  |  |
| 21 | `api_url` | `text` | sim |  |  |  |
| 22 | `tem_integracao` | `boolean` | sim |  |  |  |
| 23 | `homologado` | `boolean` | sim |  |  |  |
| 24 | `ativo` | `boolean` | não | `true` |  |  |
| 25 | `source_hash` | `text` | sim |  |  |  |
| 26 | `synced_at` | `timestamp with time zone` | não | `now()` |  |  |
| 27 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 28 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| espelho_fornecedores_pkey | PRIMARY KEY | `PRIMARY KEY (source_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| espelho_fornecedores_pkey | btree | source_id | sim | sim |  | `CREATE UNIQUE INDEX espelho_fornecedores_pkey ON public.espelho_fornecedores USING btree (source_id)` |
| idx_espelho_fornecedores_ativo | btree | ativo, razao_social | não | sim |  | `CREATE INDEX idx_espelho_fornecedores_ativo ON public.espelho_fornecedores USING btree (ativo, razao_social)` |
| idx_espelho_fornecedores_cnpj | btree | cnpj | não | sim |  | `CREATE INDEX idx_espelho_fornecedores_cnpj ON public.espelho_fornecedores USING btree (cnpj)` |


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
