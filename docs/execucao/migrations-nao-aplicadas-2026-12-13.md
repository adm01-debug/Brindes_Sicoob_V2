# Migrations da `main` ausentes no banco de producao (medicao de 2026-12-13)

Medicao direta no projeto oficial (`cfmzkthhgliqelozlmwu`) pelo pooler, depois de
identificar que o ledger de producao para em `20261209250000`.

## Medicao

- `supabase_migrations.schema_migrations`: **248 linhas**, ultima versao `20261209250000`.
- Ultimas migrations da `main`: `20261209260000`, `20261209280000`, `20261209290000`,
  `20261210120000`, `20261211080000`, `20261211130000`, `20261212200000` — **nenhuma**
  registrada no ledger.

Objetos criados por essas migrations e ausentes em producao (`to_regclass` nulo):

| versao | migration | objeto | status |
| --- | --- | --- | --- |
| `20261210120000` | PLB-27 ocorrencias de pedido | `public.sicoob_order_incidents` | AUSENTE |
| `20261210120000` | PLB-27 ocorrencias de pedido | `public.sicoob_order_incident_events` | AUSENTE |
| `20261211080000` | PLB-13/SIC-031 campanha institucional | `public.sicoob_campaigns` | AUSENTE |
| `20261211130000` | PLB-23 distribuicao por destino | `public.sicoob_order_item_destinations` | AUSENTE |
| `20261212200000` | PLB-40 comentarios do pedido Sicoob | `public.sicoob_order_comments` | AUSENTE |

## Por que o CI nao acusou

O CI valida migrations contra `origin/main` (imutabilidade) e contra o manifesto
local; **nenhum gate consulta o banco de producao**. A `main` fica verde com a
migration nao aplicada, e a tela que usa a tabela quebra so no uso real.

## Causa da nao aplicacao

`scripts/db/apply-sicoob-migrations.mjs` aplica **somente** os arquivos listados em
`TARGETS`. Seis dessas sete migrations nunca foram adicionadas em `TARGETS`, de modo
que o workflow `apply-sicoob-migrations.yml` com `confirmar=APLICAR` as ignoraria.
`20261209260000` ja constava em `TARGETS` e tambem nao foi aplicada — o workflow nao
rodou depois do merge dessa PR.

## Encaminhamento

PR `infra(db): autorizar as 6 migrations mergeadas que nunca chegaram a producao`
registra as seis em `TARGETS` com `sha256`. Depois do merge, rodar
`apply-sicoob-migrations.yml -f confirmar=APLICAR` na `main` e conferir no ledger as
sete versoes novas.