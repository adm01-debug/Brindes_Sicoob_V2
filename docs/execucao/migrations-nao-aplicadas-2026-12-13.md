# Migrations da `main` ausentes no banco de producao (medicao de 2026-12-13)

Medicao direta no projeto oficial (`cfmzkthhgliqelozlmwu`) pelo pooler, depois de
identificar que o ledger de producao para em `20261209250000`.

## Medicao

- `supabase_migrations.schema_migrations`: **248 linhas**, ultima versao `20261209250000`.
- Ultimas migrations da `main`: `20261209260000`, `20261209280000`, `20261209290000`,
  `20261210120000`, `20261211080000`, `20261211130000`, `20261212200000`,
  `20261212230000` — **nenhuma** registrada no ledger.

Objetos criados por essas migrations e ausentes em producao (`to_regclass` nulo):

| versao | migration | objeto | status |
| --- | --- | --- | --- |
| `20261210120000` | PLB-27 ocorrencias de pedido | `public.sicoob_order_incidents` | AUSENTE |
| `20261210120000` | PLB-27 ocorrencias de pedido | `public.sicoob_order_incident_events` | AUSENTE |
| `20261211080000` | PLB-13/SIC-031 campanha institucional | `public.sicoob_campaigns` | AUSENTE |
| `20261211130000` | PLB-23 distribuicao por destino | `public.sicoob_order_item_destinations` | AUSENTE |
| `20261212200000` | PLB-40 comentarios do pedido Sicoob | `public.sicoob_order_comments` | AUSENTE |
| `20261212230000` | PLB-18 versao de arte por item | `art_file_attachments.quote_item_id` e as RPCs de revisao | AUSENTE |

## Por que o CI nao acusou

O CI valida migrations contra `origin/main` (imutabilidade) e contra o manifesto
local; **nenhum gate consulta o banco de producao**. A `main` fica verde com a
migration nao aplicada, e a tela que usa a tabela quebra so no uso real.

## Causa da nao aplicacao

`scripts/db/apply-sicoob-migrations.mjs` aplica **somente** os arquivos listados em
`TARGETS`. Seis dessas oito migrations nunca foram adicionadas em `TARGETS`, de modo
que o workflow `apply-sicoob-migrations.yml` com `confirmar=APLICAR` as ignoraria.
`20261209260000` ja constava em `TARGETS` e tambem nao foi aplicada — o workflow nao
rodou depois do merge dessa PR.

`20261212230000` (PLB-18) entrou na allowlist no proprio commit que a mergeou
(`8c18647d4`, 2026-12-12 01:47 BRT) e continua nao aplicada, sendo o caso mais grave:
sem ela, `art_file_attachments` nao tem `quote_item_id` nem `status`, e o fluxo de
aprovacao de arte por item publicado pela PR #894 nao existe no banco. Ja as outras
seis entraram na `main` depois do commit que montou esta allowlist e ficaram de fora.

Confirmacao da allowlist atual da `main` (144 alvos validados com
`node scripts/db/apply-sicoob-migrations.mjs --verify-files`): as oito versoes acima
estao autorizadas; as seis que esta PR acrescenta vao de `20261209280000` a
`20261212200000`.

## Divergencia de ledger medida objeto a objeto

Comparacao entre os 724 arquivos com prefixo de versao em `supabase/migrations/` e as
248 versoes do ledger: **482 arquivos da `main` nao estao no ledger**. Desses, 22 sao
posteriores a `20261201`. Para cada um dos 22 foi extraido o objeto principal
(funcao, tabela ou cron) e conferido em producao:

| resultado | versoes | leitura |
| --- | --- | --- |
| objeto presente em producao | 16 | ledger desatualizado; nada a aplicar |
| objeto ausente | 6 | pendencia real de deploy (as 5 tabelas acima + o cron abaixo) |

A unica ausencia de `20261209260000` e o **cron** `expurgo-cache-insights-ia`; o
`DELETE` que ele executa nao depende de objeto novo, entao reaplicar a migration e
seguro (ela faz `unschedule` antes de `schedule`).

## Encaminhamento

PR `infra(db): autorizar as 6 migrations mergeadas que nunca chegaram a producao`
registra as seis em `TARGETS` com `sha256`. Depois do merge, rodar
`apply-sicoob-migrations.yml -f confirmar=APLICAR` na `main` e conferir no ledger as
oito versoes novas.