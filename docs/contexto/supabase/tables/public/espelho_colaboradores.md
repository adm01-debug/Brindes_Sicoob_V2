# public.espelho_colaboradores

> DAT-02: copia somente leitura de Dep. Pessoal V3 colaboradores + cargos + departamentos. Sem dado sensivel (LGPD).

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
| 2 | `nome_completo` | `text` | sim |  |  |  |
| 3 | `email_corporativo` | `text` | sim |  |  |  |
| 4 | `matricula` | `text` | sim |  |  |  |
| 5 | `cargo_nome` | `text` | sim |  |  |  |
| 6 | `departamento_nome` | `text` | sim |  |  |  |
| 7 | `status` | `text` | sim |  |  |  |
| 8 | `data_admissao` | `date` | sim |  |  |  |
| 9 | `ativo` | `boolean` | não | `true` |  |  |
| 10 | `source_hash` | `text` | sim |  |  |  |
| 11 | `synced_at` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| espelho_colaboradores_pkey | PRIMARY KEY | `PRIMARY KEY (source_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| espelho_colaboradores_pkey | btree | source_id | sim | sim |  | `CREATE UNIQUE INDEX espelho_colaboradores_pkey ON public.espelho_colaboradores USING btree (source_id)` |
| idx_espelho_colaboradores_cargo | btree | cargo_nome, departamento_nome | não | sim |  | `CREATE INDEX idx_espelho_colaboradores_cargo ON public.espelho_colaboradores USING btree (cargo_nome, departamento_nome)` |
| idx_espelho_colaboradores_email | btree |  | não | sim |  | `CREATE INDEX idx_espelho_colaboradores_email ON public.espelho_colaboradores USING btree (lower(email_corporativo))` |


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
