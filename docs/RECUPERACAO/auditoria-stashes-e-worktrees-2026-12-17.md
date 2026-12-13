# Auditoria de stashes e worktrees — 2026-12-17

Objetivo: garantir que nenhum trabalho de agente de IA ficou retido em `git stash` ou em worktree
abandonado. Metodo: comparacao **blob a blob** (`git hash-object` / `git rev-parse`) contra `origin/main`,
e diff real contra o **commit base de cada stash** (`stash@{n}^1`), porque diff contra `origin/main`
acusa apenas o avanco da propria main.

## Stashes (5)

| Stash | Mensagem | Conclusao | Prova |
| --- | --- | --- | --- |
| `stash@{0}` | arquivamento-14-reedicoes (12/12) | **incorporado e superado** | As 14 migrations estao em `supabase/migrations_archive/2026-12/` na main; `classify-migrations-manifest.mjs` na main tem as 14 justificativas **com** referencia ao README (versao melhor); `conflitosComProducao` roda para arquivados na main (versao corrigida) |
| `stash@{1}` | residuo PLB-23 | **incorporado** | `src/components/sicoob/orders/OrderDestinationDistributionCard.tsx` existe na main e e renderizado por `OrderLogisticsTab.tsx:121` |
| `stash@{2}` | WIP pipeline-entrega (05/12) | **incorporado e superado** | `_shared/public-endpoint-guard.ts` e `_shared/internal-service-auth.ts` existem; `error-monitor/index.ts:67` e `qa-block-monitor/index.ts` na main ja usam as versoes posteriores |
| `stash@{3}` | sic072-draft | **vazio** | patch de 0 linhas |
| `stash@{4}` | WIP reb512 (28/11) | **1 arquivo unico**: `docs/pendencias/FE-001-...md` | diff contra `stash@{4}^1` = apenas `2/-1` no doc; funcionalidade ja na main, status estava `PARCIAL` |

Acao tomada: o unico conteudo nao refletido na main (`stash@{4}`, linha de status do FE-001) foi
recuperado na branch `claude/chore-fe001-status-resolvido-261217-0100`.

Nenhum stash foi removido. Remocao, quando feita, exige antes tag `arquivo/<data>/<nome>` enviada ao GitHub.

## Worktrees (169 registrados)

Varredura: `git status --porcelain` em todos, mais `git hash-object` de cada arquivo alterado comparado
com `origin/main:<path>` e busca do blob em `git log --all --find-object`.

Resultado: **nenhum worktree contem conteudo que nao esteja na main.**

- `drifted` — os 8 arquivos (3 nao rastreados: `src/lib/sicoob/artworkComparison.ts`,
  `tests/lib/sicoob/artworkComparison.test.ts`, `supabase/migrations/20261213160000_plb18_arte_por_item.sql`)
  sao **byte a byte identicos** a main. O PLB-18 entrou como `20261213170000_plb18_arte_por_item.sql`.
- `csvrecon2`, `campw`, `qa52b` — arquivos alterados identicos a main.
- `aud3`, `pr681`, `rev-comparador-edge`, `rev-fix-laco-notificacao-raiz-`, `sic021` — as centenas de
  entradas `M`/`D` sao **estado de indice** (delecoes staged), sem arquivo de conteudo novo no disco.

## Pendencia

`docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` ainda lista FE-001 como `PARCIAL`;
a reclassificacao do CSV fica para a rodada de reconciliacao do indice (bloqueada pelas PRs #972/#973).
## Branches remotas nao mergeadas (16 vivas)

`git branch -r --no-merged origin/main` devolve 654 refs, mas 638 sao `arquivo/...` — tags de
preservacao de branches apagadas, por desenho. As 16 refs vivas foram auditadas uma a uma,
comparando blob a blob contra `origin/main` (`git rev-parse origin/<branch>:<path>`).

| Branch | Situacao |
| --- | --- |
| `claude/infra-audit-log-rls-initplan-261212-1830` (#936) | PR aberta |
| `claude/feat-plb27-baixa-por-item-261213-1301` (#972) | PR aberta |
| `claude/feat-sic031-tela-campanha-orcamentos-261216-1830` (#984) | PR aberta |
| `claude/infra-allowlist-migrations-aplicadas-261216-1930` (#985) | PR aberta (regra 8) |
| `claude/feat-db12-sic006-rotacao-e-travas-legadas-261216-2010` (#986) | PR aberta (regra 8) |
| `claude/feat-db25-realtime-quote-items-e-guard-261216-2110` (#987) | PR aberta (regra 8) |
| `claude/feat-sic031-campanha-no-orcamento-261216-2310` (#988) | PR aberta (regra 8) |
| `claude/chore-fe001-status-resolvido-261217-0100` (#989) | PR aberta |
| `claude/chore-reclassifica-pendentes-prontos-261217-0200` (#990) | PR aberta |
| `claude/chore-drift-deploy-edges-261214-1944` (sem PR) | **absorvida**: 7/7 arquivos identicos a main (EDG-55 entrou via #950) |
| `claude/fix-carrinho-teclado-261213-1440` (sem PR) | **absorvida**: 6/6 arquivos identicos a main (PLB-53 parcial entrou via #875) |
| `claude/feat-plb13-campanha-no-orcamento-261212-1900` (sem PR) | **absorvida pela #988**: 10/10 arquivos identicos |
| `claude/fix-db25-realtime-quote-items-261213-1900` (sem PR) | **superada pela #987**: mesmas duas migrations + guard, mais completo |
| `claude/feat-sic031-orcamento-campanha-261216-1810` (sem PR) | **superada**: a migration `20261216200000_plb13_campanha_vinculo_orcamento.sql` e subconjunto de `20261213030000_plb13_campanha_no_orcamento.sql` (mesma coluna, mesmo indice, mais guard de campanha encerrada e `save_quote_atomic` recriado) |
| `automation/inventario-estado` (sem PR) | **obsoleta**: snapshot de `inventario/estado/*.json` de 07/12; `banco.json` identico e `edges.json`/`rotas.json` menores que a main |
| `contexto` (sem PR) | **gerado por bot**: 1070 arquivos so em `docs/contexto/`, zero `src/`; historico orfao, sem merge base |

Nenhuma branch foi apagada. Remocao exige tag `arquivo/<data>/<nome>` no GitHub antes.

## PLB-53 — parcial real que continua na fila

`claude/fix-carrinho-teclado-261213-1440` entregou a troca de orcamento por teclado no carrinho e a
correcao de rolagem horizontal em 320px; os dois commits estao na main (`CartHeaderButton.tsx`,
`Header.tsx`, `tests/components/cart/cart-header-scroll.test.tsx`). O documento
`docs/pendencias/PLB-53-jornada-completa-por-teclado-zoom-e-leitor-de-te.md` ainda diz `NAO INICIADO`
porque a jornada completa (zoom e leitor de tela) nao foi feita — permanece na fila como trabalho a
terminar, nao como trabalho perdido.
