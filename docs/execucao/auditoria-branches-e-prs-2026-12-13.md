# Auditoria de branches e PRs — 2026-12-13

Registro da rodada de recuperação de trabalho de agentes em `Brindes_Sicoob_V2`.
Método: para cada branch, `git log --cherry-mark --right-only --no-merges origin/main...origin/<branch>`
(conta commits cujo conteúdo ainda não está na main) e, nos casos duvidosos,
`git diff --name-status HEAD origin/main` (`A` = só a main tem, `D` = só a branch tem).

## PRs abertas ao fim da rodada

| PR | Estado | Escopo | Decisão |
| --- | --- | --- | --- |
| #843 | DIRTY | Etapa 9: arquiva 14 migrations superadas | substituída pela #906 — fechar depois do merge dela |
| #883 | CI pendente | PLB-19 / SIC-071 competência de marca | aguardar CI |
| #887 | CI pendente | EDG-12 cor por vendedor no sync-quote-bitrix | regra 8 (migration + cron) — aguardar o dono |
| #889 | CI pendente | DOC-05 bloqueio de token por IP | aguardar CI |
| #894 | CI pendente | PLB-18 versionamento de arte por item | aguardar CI |
| #895 | CI pendente | PLB-43 conciliação tripla | aguardar CI |
| #896 | CI pendente | SIC-051 idempotência na edição do orçamento | aguardar CI |
| #901 | CI pendente | EDG-17 roteador de webhooks de entrada | aguardar CI |
| #904 | CI pendente | EDG-27/EDG-40 alerta de novo dispositivo | aguardar CI |
| #905 | CI pendente | PLC-24: 5 migrations fora da allowlist | **absorvida pela #907** (6 migrations, inclui `20261209260000`) |
| #906 | rebaseada | Etapa 9 (arquivamento intacto) | aguardar CI após rebase |
| #907 | CI pendente | Infra: 6 migrations mergeadas que nunca chegaram a produção | regra 8 — aguardar o dono |
| #908 | CI pendente | SIC-026: alçada do PA também no orçamento | regra 8 (migration) — aguardar o dono |
| #909 | CI pendente | PLC-47/EDG-05: declarar catálogo somente leitura antes do clique | aguardar CI |

## Branches: 42 remotas → 39

Removidas nesta rodada **após tag de arquivo no GitHub** (`arquivo/20261213/<nome>`), porque o
conteúdo já estava integralmente na `main` (0 commits exclusivos):

| Branch | Tag | Evidência |
| --- | --- | --- |
| `claude/chore-edg32-despublicar-verify-email-261202-0050` | `arquivo/20261213/chore-edg32-despublicar-verify-email` | `--cherry-mark --right-only` = 0 |
| `claude/fix-cron-notificacoes-401-261205-1930` | `arquivo/20261213/fix-cron-notificacoes-401` | 0 |
| `claude/fix-plc34-csp-gate-pre-publicacao-261205-1900` | `arquivo/20261213/fix-plc34-csp-gate-pre-publicacao` | 0 |
| `claude/docs-plc47-contrato-leitura-261206-2230` | `arquivo/20261213/plc47-pre-rebase` | conteúdo todo na main; único arquivo exclusivo (EDG-08 → RESOLVIDO em `07-edge-functions-integracoes.md`) commitado e publicado antes do descarte |

## Branch auditada e mantida

- `claude/fix-var202-alcada-superior-030300`: 18 commits "à frente" pelo contador, mas o diff contra a `main`
  é de **1 linha de indentação**. Não tem conteúdo funcional exclusivo; fica preservada até a decisão de
  arquivar.

## Migrations mergeadas que nunca chegaram a produção

Estado medido no ledger de produção: **248 versões**, última `20261209250000`.
Objetos ausentes no banco de produção (com a migration já na `main`):
`sicoob_order_incidents`, `sicoob_order_incident_events`, `sicoob_campaigns`,
`sicoob_order_item_destinations`, `sicoob_order_comments` — mais `20261209260000`, que está na allowlist e
nunca rodou. A #907 autoriza as 6 versões em `scripts/db/apply-sicoob-migrations.mjs` (TARGETS 143).
Detalhe em `docs/execucao/migrations-nao-aplicadas-2026-12-13.md`.

## Reconciliações de status

- **SIC-061** → `BLOQUEADA_EXTERNA`: a alçada por valor e por categoria existe e é editável
  (`AdminVerbasPage` grava `limite_alcada` em `pa_budgets` por PA/mês e por categoria via RPC
  `edit_pa_budget`). O que falta — nº mínimo de propostas, janelas de aprovação, responsáveis e versão da
  política — depende de definição das cooperativas e não tem regra de negócio escrita.
- **PLC-47 / EDG-05** → implementado nesta rodada (#909): a entrada de UI para o cadastro de produto passou a
  declarar o contrato somente leitura antes do clique.

## Pendência de ambiente (registrada, não desta rodada)

`tests/components/admin/ProductsManager.test.tsx` falha com
`Cannot read properties of null (reading 'useRef')` em **qualquer** worktree, inclusive na `main` sem
alteração — é o `node_modules` montado por cópia/hardlink entre worktrees resolvendo duas cópias de React.
A suíte de UI não é confiável localmente enquanto isso não for corrigido; a validação de front nesta rodada
usou `tsc --noEmit`, `eslint`, `check:aschild-nesting` e os testes de `tests/lib` + `ProductFormFullscreen`.