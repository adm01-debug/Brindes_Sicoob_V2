# Auditoria de branches remotas — 31/12/2026

Branch padrão: `main`. Referência da prova (D): `debf36425e6f822053847bb78def74901041a2fd`, árvore
`b4b72c051c48ecfe1ab204a419a6e06b1e688431`. Inventário tirado às 11:30 UTC, com clone completo.

| Veredito | Branches |
|---|---|
| EXCLUÍDA (conteúdo provado na `main` ou obsoleto) | 19 |
| MANTIDA (tem trabalho que a `main` não tem) | 13 |
| ATIVA (commit nas 24h anteriores ao inventário; não tocada) | 34 |
| **Total do inventário** | **66** |

Nenhuma branch excluída tinha PR aberta, então nenhuma PR foi fechada. As 20 PRs abertas no inventário são
todas de branches ATIVAS. Só `main` é protegida. Não havia branch de dependabot nem de renovate.

## Como foi provado

1. `git rev-list --count D..B` = 0: nenhum caso.
2. `git merge-tree --write-tree D B` com saída 0 e árvore igual à de D: "árvore = D" nas tabelas.
3. Nas demais, resíduo arquivo a arquivo: blob exato no histórico de D, linha ausente em D e merge de três
   vias por arquivo. Nas excluídas, também os commits intermediários e os pais de stash (índice e arquivos
   não rastreados), que não aparecem na árvore da ponta.
4. Migrations do resíduo conferidas em `supabase_migrations.schema_migrations` do projeto oficial, só
   leitura. Edge functions sondadas com `OPTIONS` (404 `NOT_FOUND` = não publicada).

Para restaurar uma branch excluída: `git push origin <SHA>:refs/heads/<nome>`, enquanto o GitHub ainda
guardar o commit.

## EXCLUÍDAS (19)

| Branch | SHA da ponta | PR | Prova |
|---|---|---|---|
| `claude/feat-busca-completa-digitando-2712291240` | `1e5b6c77d844790ac0033bc0b37227708d960e77` | #1293 fechada | árvore = D |
| `claude/feat-filtro-padrao-pedidos-2712290200` | `bd10ec985277af047e44d55584a1b16bad021d46` | #1288 fechada | árvore = D |
| `claude/feat-historico-alcadas-2712290130` | `6d8ea08dc75cb4d0d21a8b7a5b3efe129fa0b78b` | #1287 fechada | árvore = D |
| `claude/fix-custo-atestado-261226-1553` | `ed4ee65680de89daa0b1c1f0a252f504393e5f54` | #1278 fechada | árvore = D |
| `claude/fix-importacao-numero-br-261226-1602` | `17f799c4c43f235f97d8249927215a6215b854bd` | #1266 fechada | árvore = D |
| `claude/fix-validade-permissao-261226-1553` | `46b7dce1cc585ea1097cf5da9ab85d8243d3976c` | #1264 fechada | árvore = D |
| `claude_pink/sleepy-cannon-qwi9gm` | `e6ecae507b14f38b7837991cc245188af0b00ddc` | — | Obsoleta: só regenera `graphify-out/` para `03f29a24`; a `main` regenerou depois, para `42d58aff`, em `1d9900913` (#1274) |
| `copilot/fila-207-261226-1732` | `9c72d4d94c997b9c2bb88e6de5f279bb158202cc` | #1270 fechada | Obsoleta: só `docs/garimpo/apagados-pr-1246.md`, refeito em `e3e256185` (#1271, "Substitui a #1270") |
| `resgate/20261223/bundle-rev-comparador-edge-mudancas-8580a82` | `8580a823849e37bd90076630c42421205923a2ec` | — | Commit-pai `5ae4b4c73` com resíduo zero. A ponta é cópia antiga da árvore: 203 blobs do histórico de D e `dompurify` 3.4.17 (D: 3.5.1, `package.json:273`). O que ela tem e D não tem foi removido em `818bea7d9`, `e644c3a1e`, `560062a49`, `2af64bdbf` e `c5f72f8bf` |
| `resgate/20261223/bundle-rev-fix-laco-notificacao-raiz-mudancas-5886de2` | `5886de2ce5d793afb4c8d5b5ddc633812f2fba60` | — | Commit-pai `6f9fa8252` com resíduo zero. Cópia antiga da árvore: 187 blobs do histórico de D, 0 linha nova; mesmos commits de remoção da anterior |
| `resgate/20261223/claude/chore-manutencao-261216-0853-a03aab4f-cd9ea29` | `c66e3fe6bd0d3eb071684448a3b636d1cae73386` | #1243 fechada | Só formatação: os 4 arquivos compilam idênticos aos de D (`esbuild --minify`, mesmo sha256) |
| `resgate/20261223/fix-qa33-encoding-2c1b2e9` | `2c1b2e92ba33adc1bd37a2903bdee8da188041dc` | — | Incorporada por `f607b8af1` (#1175): 0 linha ausente em D |
| `resgate/20261223/insp-qa33-df0ed66` | `df0ed664ff01fa1de91dd8bdd47262444a0b4969` | — | Incorporada por `f607b8af1` (#1175): a única linha diferente, o import de `ci-health.json?url`, está em `src/pages/TestDashboard.tsx:13` como `new URL(...)` |
| `resgate/20261223/stash1-b823aba` | `cc8ee92ed575a6855ac9697ca02ead3715e37d23` | #1245 fechada | Entrada A-05 em `scripts/db/apply-sicoob-migrations.mjs:1064`, mesmo sha256, aplicada em produção. O resto são marcadores de conflito em `verba-lifecycle.json`; D tem a rodada mais nova (linhas 139 a 141) |
| `resgate/20261223/stash3-4248da5` | `4248da582dc420b94e319f8b1d85426c3b53a91b` | — | Incorporada por `05a720068` (#1007): `useGlobalSearch.ts:176`, `:185` e `:544` têm as mesmas funções com `sellerScope` a mais. Arquivo não rastreado igual ao de D |
| `resgate/20261223/stash4-aadffb9` | `aadffb920fd7e6bc19d16a321a4b46c5c2e72885` | — | Correção de status da PLB-43 está em `20261212290000_plb43_conciliacao_tripla_status_en.sql`; em produção `sicoob_budget_close_blockers` já usa `delivered`/`completed`. As 14 entradas do manifesto estão em `classify-migrations-manifest.mjs:71-84` |
| `resgate/20261223/stash6-240edf4` | `240edf428bb06e371a31c3e2ca55b578ecb45933` | — | Os 5 arquivos da ponta são blobs do histórico de D. O rascunho intermediário do pipeline (QA-40) virou `scripts/deploy/*` em `a0cd83943` (#681) |
| `resgate/20261223/stash7-feaa1ff` | `feaa1ff1f904505235e8465403a1c12d4bfb0f11` | — | Versão anterior do botão de dossiê; D tem `src/components/bi/ShareDossierButton.tsx` de `4df430428` (#727), com `bi-share-dossier` em `deploy-sicoob-functions.yml:127`. Arquivo não rastreado igual ao de D |
| `resgate/20261223/stash8-2be26d0` | `2be26d0c8cc7e213658e847d17d7c67757dd8651` | — | Uma frase de ficha; D tem a mesma conclusão com data posterior em `docs/pendencias/FE-001-*.md` (`31d13e4d8`, #1206) |

## MANTIDAS (13)

Nenhuma foi portada: doze têm DDL ou workflow pendente, e a `stash5` esbarra em PRs abertas no mesmo
arquivo. Nenhuma das migrations listadas consta no ledger de produção. As versões `20261223120000` e
`20261224190000` constam, mas com outro nome (`var162_realtime_chaves_mcp` e `cria_tabela_local_products`).

| Branch | SHA | PR | O que falta na `main` |
|---|---|---|---|
| `claude/chore-consolida-migrations-pendentes-2912291550` | `c9b2ddbbab` | #1311 fechada | DDL. 9 migrations ausentes: PLA-T074, SIC-002, SIC-080, SIC-113, SIC-070, EDG-34, validade de preço, PLC-35 e PLC-66. Há migration de mesmo nome nas PRs #1346, #1345, #1342, #1321, #1212 e #1198 |
| `claude/fix-1198-ci-2912311000` | `f778106ae4` | — | DDL e CI. PLC-66: migration `20261223120000_plc66_*`, `scripts/qa/simular-teto-reenvio-crm.py`, passo em `sicoob-ci.yml` e ficha. Mesmo tema da #1198 |
| `claude/fix-1301-refs-2912311200` | `01fb5bf135` | #1304 fechada | Grande, com DDL. 92 arquivos com resíduo (73 ausentes): 38 migrations ausentes, 16 arquivos novos em edge functions (`outbound-event-worker` e `recheck-file-scans` não publicadas) e telas de revisão de pedido e carteira. Mesmo tema da #1301 |
| `claude/fix-edg26-publica-edges-do-cron-27121635` | `3958129fec` | #1286 fechada | Grande, com DDL e CI. 659 arquivos com resíduo (229 ausentes), 42 migrations ausentes e 17 workflows |
| `copilot/chore-stub5-241223-2000` | `c2a31dd128` | #1235 fechada | Grande, com DDL e CI. 691 arquivos com resíduo (251 ausentes), 42 migrations ausentes e 16 workflows |
| `copilot/fix-edg29-observacao-cliente-231222-1600` | `ec28a3ca1e` | #1194 fechada | DDL e CI. A observação do cliente e o contato do vendedor já estão em produção (`20261213040000`). Faltam o filtro de vendedor excluído (`p.deleted_at IS NULL`), `scripts/qa/simular-projecao-aprovacao-publica.py` e o passo em `ci.yml` |
| `resgate/20261223/fix-plc35-registro-e9d4f01` | `e9d4f01e78` | — | DDL e CI. PLC-35: migration `20261223120000_plc35_alerta_hook_silencioso.sql`, `scripts/qa/simular-plc35-consulta-negada.py` e passo em `sicoob-ci.yml`. Mesmo tema da #1321 |
| `resgate/20261223/stash0-a6a98fd` | `a38de2704e` | #1244 fechada | CI. Passo da EDG-29 em `ci.yml` e entrada em `automation.config.json`; está inteira dentro da `copilot/fix-edg29-*` |
| `resgate/20261223/stash5-a2474bd` | `a2474bda1a` | — | Front, 1 linha: `cooperativeId={order.cooperative_id}` em `<OrderLogisticsTab>`, ausente em `src/pages/sicoob/orders/OrderDetailPage.tsx:303`. Não portada porque #1349, #1343, #1301 e #1283 estão abertas no mesmo arquivo. O restante já está em D |
| `resgate/20261223/t087docs-NAO-COMMITADO-d94fc51` | `d94fc5167c` | — | Grande, com DDL e CI. 233 arquivos com resíduo (70 ausentes): SIC-114, SIC-133, PLB-49, SIC-141, SIC-090, PLA-T088, PLB-12 e SIC-015. Mesmo tema das #1348, #1335 e #1295 |
| `resgate/20261223/t087docs-untracked-632e2d0` | `632e2d0a5a` | — | Idem à anterior, com 236 arquivos (71 ausentes) |
| `resgate/20261223/tmp1172-309bcd0` | `309bcd0896` | — | DDL e CI. Mesmo conjunto de arquivos da `fix-plc35-registro` |
| `tmp1212` | `d97c7d5da6` | — | DDL. SIC-002: migration `20261223130000_sic002_central_escopo_singular.sql`, `CentralDashboardPage.tsx`, `centralService.ts`, rota `/central` e fichas. Mesmo tema da #1212 |

## ATIVAS (34)

Commit nas 24h anteriores ao inventário. Não foram tocadas nem tiveram o resíduo classificado. Horários em
BRT, salvo a `contexto` (UTC).

| Branch | SHA | Último commit | PR |
|---|---|---|---|
| `ci/resgate-workflows-1303` | `b95bd7f3d4` | 30/12 21:09 | — |
| `claude/feat-resgate-edg26-2912290700` | `763f2e412f` | 31/12 02:06 | #1301 aberta |
| `claude/feat-resgate-plc35-2912290120` | `c28b2368b8` | 30/12 13:15 | #1297 fechada |
| `claude/feat-resgate-t087-2712291540` | `b21acc486c` | 30/12 22:57 | #1295 aberta |
| `claude/feat-resgate-workflows-runbooks-2912291600` | `53d018af74` | 30/12 23:25 | #1303 aberta |
| `claude/fix-edg34-scanner-upload-261226-0233` | `6b032618d0` | 30/12 22:30 | #1279 aberta |
| `claude/fix-sic070-invalida-arte-261226-0233` | `771e7e974d` | 30/12 22:30 | #1281 aberta |
| `claude/limpeza-tmp-241223-1600` | `f76b510b38` | 30/12 08:50 | — |
| `claude/resgate-resgate20261223-271223-1545` | `b974d8c695` | 30/12 22:58 | #1283 aberta |
| `contexto` | `cc1ad2e2df` | 31/12 11:17 UTC | — (gerada por `contexto.yml`) |
| `copilot/chore-fluxos-do-github-3112301100` | `7649f19ba4` | 31/12 08:13 | #1350 aberta |
| `copilot/feat-lote-banco-banco-31010500` | `984c3bb8da` | 31/12 04:39 | #1346 aberta |
| `copilot/feat-pla-t074-orfaos-31010500` | `f0bfcd129b` | 31/12 04:39 | #1345 aberta |
| `copilot/feat-plc35-alerta-hook-silencioso-261222-0807` | `d59757865a` | 30/12 13:16 | #1172 fechada |
| `copilot/feat-resgata-t087-3012301800` | `51196f833d` | 31/12 08:06 | #1335 aberta |
| `copilot/fix-lote-entrega-1-31010420` | `788610ad66` | 31/12 04:46 | #1343 aberta |
| `copilot/fix-pfo-supervisor-nao-apaga-2912292135` | `6d03c62e92` | 30/12 13:14 | #1317 fechada |
| `copilot/fix-pla-t074-coleta-orfaos-storage-221226-0721` | `cfe02e545c` | 30/12 13:16 | #1171 fechada |
| `copilot/fix-plc66-teto-reenvio-crm-231223-0120` | `e83397b2ce` | 31/12 08:17 | #1198 aberta |
| `copilot/fix-rls-backup-bitrix-241231-0100` | `3aa4014e19` | 31/12 05:52 | #1324 aberta |
| `copilot/fix-rls-validade-preco-261231` | `2e46a3ed5b` | 31/12 04:46 | #1342 aberta |
| `copilot/fix-sic002-sic056-231223-1200` | `87d3296ded` | 31/12 01:03 | #1212 aberta |
| `copilot/fix-sic080-heranca-arte-31010500` | `1fade29613` | 31/12 04:36 | #1344 aberta |
| `copilot/fix-sicoob-recompra-arte-291226` | `c6eebc973b` | 30/12 21:08 | — |
| `copilot/infra-qa39-e2e-noturno-orcamento-221222-2330` | `c033fe10ec` | 31/12 08:17 | #1184 aberta |
| `copilot/resgate-20261223-dedup-3112300900` | `98535e94f2` | 31/12 07:47 | #1349 aberta |
| `copilot/resgate-plc35-consulta-negada-2912292230` | `66661437c1` | 31/12 04:18 | #1321 aberta |
| `copilot/resgate-t087-dedup-3112300900` | `e320d2c9dd` | 31/12 07:57 | #1348 aberta |
| `feat/resgate-edg26-1301` | `0f3f18875c` | 30/12 21:09 | — |
| `feat/resgate-t087-1295` | `c0e41909f6` | 30/12 21:09 | — |
| `feat/sicoob-lote-7-migrations-1273` | `4750b657ee` | 30/12 21:10 | — |
| `fix/banco-backup-bitrix-1324` | `2401690716` | 30/12 21:09 | — |
| `fix/resgate-7-branches-1302` | `8d56aedce0` | 30/12 21:09 | — (árvore = D; excluível quando sair da janela de 24h) |
| `test/heranca-arte-1320` | `abc3bfa5bb` | 30/12 21:09 | — |

## Movimento durante a auditoria

Outros agentes continuaram trabalhando depois do inventário:

- `copilot/infra-qa39-e2e-noturno-orcamento-221222-2330`: a #1184 foi mergeada às 11:39 UTC (`a62509d39`) e a
  branch foi apagada por outro agente, não por esta auditoria.
- `copilot/fix-edg34-formato-upload-3112301000` (`ba3858fc8d`): criada depois do inventário. Tratada como
  ATIVA, não tocada.
- `claude/docs-auditoria-branches-261231-0845`: criada por esta auditoria, só com este arquivo; a ser apagada
  depois do merge.

## Achados fora do escopo (não corrigidos)

- **Distribuição por destino sem PA para escolher.** `OrderDetailPage.tsx:303` não passa `cooperativeId`
  para `OrderLogisticsTab`; sem ele, `useOrderItemDistribution.ts` não consulta os PAs
  (`enabled: Boolean(cooperativeId)`) e a lista fica vazia. Diagnóstico por leitura de código; não foi
  reproduzido na tela. A correção está na `stash5`.
- **`quote-sync` ainda responde em produção** (`OPTIONS` 200), embora o fonte tenha saído da `main` em
  `c5f72f8bf` (#1138).
- **`20261212240000_plb43_conciliacao_tripla.sql` contém status que não existem** (`entregue`/`concluido`).
  Não é problema em produção, corrigido por `20261212290000`; só importa se alguém reaplicar o arquivo isolado.
