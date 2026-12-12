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
## Apêndice — remoção byte a byte em 2026-12-13 (segunda passagem)

Cada branch abaixo foi comparada **por conteúdo final**, não por histórico: para todo arquivo que diferia do
merge-base, comparou-se o blob da `main` com o blob da branch (`git diff origin/main:<arquivo> <branch>:<arquivo>`).
Critério de remoção: nenhum trecho exclusivo de código na branch, ou o trecho exclusivo é versão **anterior**
substituída na `main` por implementação mais completa. Toda branch ficou preservada na tag indicada antes da exclusão.

### Branches sem nenhum conteúdo próprio

| Branch removida | Tag de arquivo | SHA |
| --- | --- | --- |
| `claude/arquivo-sic021-autoridade-perfil-ja-incorporado-261210-1130` | `arquivo/20261213/sic021-autoridade-perfil` | `15a65e5fd` |

### Branches obsoletas com evidência de conteúdo já superado

| Branch removida | Tag de arquivo | SHA | Evidência |
| --- | --- | --- | --- |
| `claude/fix-var202-alcada-superior-030300` | `arquivo/20261213/var202-alcada-superior` | `55fdf443c` | `automation.config.json`: 193 registros contra 194 da `main`, **0 exclusivos, 0 divergentes**; o step `simular-alcada-superior-sicoob.py` já está em `ci.yml:161`; a migration `20261202170000` foi substituída por `20261207400000`, aplicada em produção |
| `claude/arquivo-acl-industry-top-products-ja-incorporado-261210-1130` | `arquivo/20261213/acl-industry-top-products` | `c3902212c` | `TARGETS`: 77 entradas contra 138, **nenhuma exclusiva** |
| `claude/arquivo-dedupe-comparison-price-watcher-ja-incorporado-261210-1130` | `arquivo/20261213/dedupe-comparison-price-watcher` | `d9f8caf9b` | a `main` tem o guard PLC-38 (`guardPublicEndpoint`) que a branch não tem; dedupe de notificação já presente nos dois |
| `claude/arquivo-quicktestlogin-ja-incorporado-261210-1130` | `arquivo/20261213/quicktestlogin` | `196e407b3` | `QuickTestLogin.tsx` e `encryption.ts` foram removidos de propósito no #589 ("tinham segredo no código do front") |
| `claude/arquivo-{cobertura-allowlist-edges,edg32-conteudo,edg41-cron-watchers-preco,manifesto-release-sha,prompt-injection-edges-ia,tmp575-simulador,tmp576b-edg41,adm34-selo-origem-bi,pr521-adm39,pr529-fe031,pr539-edg07,pr546-adm27,docs-auditoria-lacunas}-ja-incorporado-*` | `arquivo/20261213/<slug>` | ver tags | a `main` é mais nova em todos os arquivos de código divergentes (guards de credencial, `ranquearCandidatos`, `source-only` com QA-62); `error-monitor` e `qa-block-monitor` presentes na `main` com rationale mais completo |
| `claude/feat-adm18-historico-de-cupom-261205-1537` | `arquivo/20261213/adm18-historico-cupom` | `354412fe6` | PR #701 fechada sem merge; ADM-18 entregue na `main` por `CouponRedemptionsPanel.tsx` (usado em `CouponManager.tsx:207`) + migration `20261207120000_cupom_resgate_atomico.sql` |
| `claude/feat-edg09-creds-health-261206-1945` | `arquivo/20261213/edg09-creds-health` | `b0c9713f7` | PR #745 fechada sem merge; `creds_health` entregue na `main` em `expert-chat/index.ts:613` |

Resultado: **46 → 21 branches** (as 16 restantes têm PR aberta; `main`, `contexto`, `computador_local`,
`automation/inventario-estado` e uma do dependabot ficam por serem espelho ou rotina).