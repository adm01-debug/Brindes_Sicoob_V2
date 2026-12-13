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