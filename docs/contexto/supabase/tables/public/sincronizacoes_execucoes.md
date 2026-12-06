# public.sincronizacoes_execucoes

> DAT-01/DAT-02: historico de cada rodada de espelhamento. Alvo e o nome da tabela de destino.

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
| 2 | `fonte` | `text` | não |  |  |  |
| 3 | `alvo` | `text` | não |  |  |  |
| 4 | `iniciado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 5 | `finalizado_em` | `timestamp with time zone` | sim |  |  |  |
| 6 | `status` | `text` | não | `'em_andamento'::text` |  |  |
| 7 | `registros_lidos` | `integer` | não | `0` |  |  |
| 8 | `registros_gravados` | `integer` | não | `0` |  |  |
| 9 | `registros_desativados` | `integer` | não | `0` |  |  |
| 10 | `erro` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sincronizacoes_execucoes_fonte_check | CHECK | `CHECK (fonte = ANY (ARRAY['singu'::text, 'departamento_pessoal'::text]))` |  |  | sim |
| sincronizacoes_execucoes_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sincronizacoes_execucoes_status_check | CHECK | `CHECK (status = ANY (ARRAY['em_andamento'::text, 'sucesso'::text, 'parcial'::text, 'erro'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_sincronizacoes_execucoes_recente | btree | fonte, alvo, iniciado_em | não | sim |  | `CREATE INDEX idx_sincronizacoes_execucoes_recente ON public.sincronizacoes_execucoes USING btree (fonte, alvo, iniciado_em DESC)` |
| sincronizacoes_execucoes_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sincronizacoes_execucoes_pkey ON public.sincronizacoes_execucoes USING btree (id)` |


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
