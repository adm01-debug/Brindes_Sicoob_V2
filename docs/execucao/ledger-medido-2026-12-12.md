# Ledger medido contra o banco real — 12 e 13/12/2026

Consulta direta em `supabase_migrations.schema_migrations` do projeto `cfmzkthhgliqelozlmwu`
(pooler `aws-0-us-east-1`), nao pela Management API.

Documento iniciado por outra sessao em 12/12 (`docs/execucao/ledger-medido-2026-12-12.md` na branch
`claude/fix-plc24-ledger-13-migrations-efetivadas-261212-0350`) e reconferido em 13/12 contra a `main`
atual. Os numeros abaixo sao os remedidos em 13/12; onde divergirem do texto original de 12/12, vale
esta versao.

## Numeros

| Medida                                                         | Valor                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------ |
| Versoes no ledger de producao                                  | 248                                                    |
| Primeira / ultima versao no ledger                             | `000` / `20261209250000`                               |
| Arquivos `.sql` em `supabase/migrations/`                      | 732 (725 com prefixo de versao; 724 versoes unicas)    |
| Versoes do repo fora do ledger                                 | 482                                                    |
| Versoes no ledger sem arquivo no repo                          | 0 (so as 6 do schema inicial, `000`..`005`)            |
| Autorizadas a aplicar (`TARGETS`) antes / depois desta mudanca | 137 / 144                                              |

`node scripts/db/check-migration-ledger-drift.mjs --baseline-file scripts/db/migration-ledger-baseline.json`
sai com `Ledger: 248; ...; pendencias: 511.` — a mesma ordem de grandeza do run noturno
[48893964244](https://github.com/adm01-debug/Brindes_Sicoob_V2/actions/runs/48893964244) de 11/12/2026,
o que confirma que a divergencia e o estado real da `main`, nao um efeito local.

## O que esta divergencia significa

482 versoes fora do ledger **nao** sao 482 objetos ausentes no banco. A classificacao real
(`node scripts/db/classify-migrations-manifest.mjs`) da rotulos de efeito; a conferencia objeto a objeto
feita em 13/12 para as **22 versoes posteriores a `20261201`** encontrou:

| resultado                                           | versoes | leitura                                     |
| --------------------------------------------------- | ------: | ------------------------------------------- |
| objeto principal presente em producao               |      16 | ledger desatualizado; nada a aplicar        |
| objeto principal ausente                            |       6 | pendencia real de deploy                    |

A medicao objeto a objeto desta rodada esta em
`docs/execucao/migrations-nao-aplicadas-2026-12-13.md`, com a tabela por versao e objeto.

## Aplicacao desta rodada

Seis migrations mergeadas na `main` entre 09 e 12/12/2026 nunca entraram na allowlist de aplicacao e,
por isso, nunca chegaram ao banco de construcao:

- `20261209280000_plb09_seed_tabela_frete_configuravel.sql`
- `20261209290000_plb09_freight_table_leitura_cooperado.sql`
- `20261210120000_plb27_ocorrencias_de_pedido.sql`
- `20261211080000_plb13_campanha_institucional.sql`
- `20261211130000_plb23_distribuicao_manual_destino.sql`
- `20261212200000_plb40_sicoob_order_comments.sql`

As seis foram adicionadas a `TARGETS` em `scripts/db/apply-sicoob-migrations.mjs` (144 autorizadas).
O `--apply` do workflow `apply-sicoob-migrations.yml` detecta "ja aplicada" e valida nome e conteudo;
por isso a proxima execucao deixa o ledger em 256 versoes (248 + 8: as seis acima e as duas que a
`main` ja autorizava, `20261209260000` e `20261212230000`), sem reaplicar nada.

## O que continua pendente

- as 14 versoes `local_sem_ledger` que sao reedicoes de uma versao posterior ja efetivada
  (`20261202160000` … `20261209210000`): precisam de veredito curado em `SUPERADAS_CURADAS` e
  arquivamento em `migrations_archive/2026-12/`; o gate `check-migration-immutability` hoje **recusa**
  mover arquivo de `supabase/migrations/`, entao isso depende da PR #843/#906;
- regenerar `scripts/db/migration-ledger-baseline.json` com a foto pos-aplicacao, para o drift noturno
  parar de acusar as entradas ja conhecidas;
- `idx_sicoob_orders_consolidation` — **medido em 12/12 e descartado como lacuna**: a migration
  `20261207270000_sic046_desdobrar_consolidacao_em_pedidos.sql` declara
  `CREATE INDEX ... ON sicoob_orders (consolidation_id) WHERE consolidation_id IS NOT NULL`, mas o banco
  ja tem `ux_sicoob_orders_one_consolidation ON sicoob_orders (consolidation_id, id) WHERE consolidation_id IS NOT NULL`,
  cujo prefixo cobre exatamente as mesmas consultas. Criar o indice declarado seria duplicar estrutura
  com o mesmo plano de acesso — nao entra migration nova para isso.