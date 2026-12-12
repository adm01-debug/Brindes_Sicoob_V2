# Ledger medido contra o banco real — 12/12/2026

Consulta direta em `supabase_migrations.schema_migrations` do projeto `cfmzkthhgliqelozlmwu`
(pooler `aws-0-us-east-1`), não pela Management API.

## Números

| Medida                                                         | Valor                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Versões no ledger de produção                                  | 248                                                                       |
| Primeira / última versão no ledger                             | `000` / `20261209250000`                                                  |
| Arquivos `.sql` em `supabase/migrations/`                      | 750 (729 versões ativas + 1 versão duplicada + 3 em `migrations_archive`) |
| Versões do repo fora do ledger                                 | 481                                                                       |
| Versões no ledger sem arquivo no repo                          | 0                                                                         |
| Autorizadas a aplicar (`TARGETS`) antes / depois desta mudança | 137 / 142                                                                 |

`node scripts/db/check-migration-ledger-drift.mjs --baseline-file scripts/db/migration-ledger-baseline.json`
sai com `Ledger: 248; arquivos: 750; pendências: 511.` — mesma saída do run noturno
[48893964244](https://github.com/adm01-debug/Brindes_Sicoob_V2/actions/runs/48893964244)
(11/12/2026), o que confirma que a divergência é o estado real da `main`, não um efeito local.

## O que esta divergência significa

481 versões fora do ledger **não** são 481 objetos ausentes no banco. A classificação real
(`node scripts/db/classify-migrations-manifest.mjs`) sobre as 750 migrations dá:

| Rótulo                                                                  | Quantidade |
| ----------------------------------------------------------------------- | ---------: |
| `aplicada` (efeito já presente em produção, fora do fluxo versionado)   |        427 |
| `nunca-aplicada` (não declara objeto nomeado ou declara objeto ausente) |        246 |
| `conflitante` (o arquivo não aplica no estado atual do banco)           |         44 |
| `superada` (capacidade mudou de lugar; ver `SUPERADAS_CURADAS`)         |         33 |

Ou seja: **o passivo de schema é menor do que o passivo de escrituração.** O que falta é registrar no
ledger o que já tem efeito, e arquivar o que foi superado — não reaplicar 481 migrations.

## Aplicação desta rodada

Cinco migrations mergeadas na `main` entre 09 e 11/12/2026 nunca entraram na allowlist de aplicação
e, por isso, nunca chegaram ao banco de construção:

- `20261209280000_plb09_seed_tabela_frete_configuravel.sql`
- `20261209290000_plb09_freight_table_leitura_cooperado.sql`
- `20261210120000_plb27_ocorrencias_de_pedido.sql`
- `20261211080000_plb13_campanha_institucional.sql`
- `20261211130000_plb23_distribuicao_manual_destino.sql`

As cinco foram adicionadas a `TARGETS` em `scripts/db/apply-sicoob-migrations.mjs` (142 autorizadas).
O `--apply` do workflow `apply-sicoob-migrations.yml` detecta "já aplicada" e valida nome e conteúdo;
por isso a próxima execução deixa o ledger em 254 versões, sem reaplicar nada.

## O que continua pendente

- as 14 versões `local_sem_ledger` que são reedições de uma versão posterior já efetivada
  (`20261202160000` … `20261209210000`): precisam de veredito curado em `SUPERADAS_CURADAS` e
  arquivamento em `migrations_archive/2026-12/`; o gate `check-migration-immutability` hoje **recusa**
  mover arquivo de `supabase/migrations/`, então isso depende da PR #843;
- regenerar `scripts/db/migration-ledger-baseline.json` com a foto pós-aplicação, para o drift noturno
  parar de acusar as entradas já conhecidas;
- `idx_sicoob_orders_consolidation` — **medido em 12/12 e descartado como lacuna**: a migration
  `20261207270000_sic046_desdobrar_consolidacao_em_pedidos.sql` declara
  `CREATE INDEX … ON sicoob_orders (consolidation_id) WHERE consolidation_id IS NOT NULL`, mas o banco
  já tem `ux_sicoob_orders_one_consolidation ON sicoob_orders (consolidation_id, id) WHERE consolidation_id IS NOT NULL`,
  cujo prefixo cobre exatamente as mesmas consultas. Criar o índice declarado seria duplicar estrutura
  com o mesmo plano de acesso — não entra migration nova para isso.
