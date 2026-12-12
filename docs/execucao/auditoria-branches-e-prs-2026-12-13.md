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
## Terceira passagem — 30 refs remotas em 2026-12-13 (auditoria fechada)

Medição confiável é `git for-each-ref refs/remotes/origin` (**30 refs** nesta data). `git branch -r`
devolveu 686 entradas nesta sessão e não serve para contar branches. `git branch --remote` lista
referências fantasmas de fetches interrompidos.

Estado medido (`git merge-base --is-ancestor origin/<b> origin/main`):

| Situação | Quantidade | Detalhe |
|---|---:|---|
| Incorporadas na `main` | 3 | `main`, `origin`, `computador_local` |
| Trabalho recuperado em PR aberta desta sessão | 24 | #907, #911–#921 |
| Rotina automática | 1 | `automation/inventario-estado` |
| Espelho antigo | 1 | `contexto` (522 commits, história não relacionada) |
| Dependabot (regra 8) | 1 | `dependabot/github_actions/github/codeql-action/autobuild-4.39.5` |

### Três branches sem PR — conferidas byte a byte

**`claude/chore-etapa9-arquiva-14-migrations-superadas-261209-2330`** (`6b409bf54`, 09/12 23:30).
Arquiva 14 migrations em `migrations_archive/2026-12/`, cria o `README.md` do archive e o documento
`docs/execucao/evidencias/SUPERADAS_CURADAS_etapa9_261209.md`, e mexe em `migrations_manifest.json` e
`tests/scripts/check-migration-immutability.test.ts`. **Conteúdo absorvido integralmente pela #918**:
os 15 nomes arquivados são o mesmo conjunto (`comm -23` vazio nos dois sentidos), e
`SUPERADAS_CURADAS_etapa9_261209.md`, `migrations_archive/2026-12/README.md` e `migrations_manifest.json`
são **idênticos** (`git diff --quiet` entre os blobs). Não há nada exclusivo a recuperar.

Tag de arquivo: `arquivo/2026-12-13/etapa9-arquiva-14`.

**`claude/fix-sic051-idempotencia-edicao-261212-2100`** (`ef99846d2`, 12/12 21:00). Diff contra a #913
restrito aos arquivos da feature (`quote-edit-key.ts`, `useQuoteBuilderState.ts`, `useQuotes.ts`,
`QuoteService.ts`, `quote-edit-key.test.ts`, migration `20261212250000`): **zero**. A única diferença é
`src/integrations/supabase/types.ts` com 59 linhas a menos — a branch de 21:00 não tem os tipos de PLB-18
e PLB-40 que entraram na `main` depois das 06:40. É a mesma entrega com base mais velha.

Tag de arquivo: `arquivo/2026-12-13/sic051-2100`.

**`claude/feat-plb43-conciliacao-tripla-261212-2135`** (`776a55c0f`, 12/12 21:35). Diff contra a #914
restrito aos arquivos da feature (`budgetCloseBlockers.ts`, `BudgetsTab.tsx`, `GestorAuditPage.tsx`,
`budgetService.ts`, `budget-close-blockers.test.ts`, `sicoobBudgetService.test.ts`, migration
`20261212240000`): **zero** — inclusive o commit `test(plb43)`, que a #914 já traz.

Tag de arquivo: `arquivo/2026-12-13/plb43-2135`.

### Branches regressivas que ficaram atrás da `main`

Duas branches de 13/12 foram abertas de uma base anterior a merges do mesmo dia e por isso **apagam**
trabalho se comparadas à `main`. Elas não são a versão correta do trabalho:

| Branch | SHA | Sintoma | Versão correta |
|---|---|---|---|
| `claude/fix-sic026-alcada-orcamento-261213-0100` | `94bd659b3` | diff contra a `main` remove 1485 linhas (`20261212230000_plb18`, `QuoteItemArtVersionsPanel`, `useQuoteItemArtVersions`, `quoteItemArtVersionService`, `conflict-version-error`, `edge-function-error`) | `claude/feat-sic026-alcada-orcamento-261212-0650` (`08afd58b1`, 2 commits), na #915 |
| `claude/chore-etapa9-arquiva-14-migrations-superadas-261209-2330` | `6b409bf54` | mesma natureza, porém **sem** perda de conteúdo: comparado com a #918 os arquivos são idênticos | #918 |

Prova da absorção do SIC-026: o worktree da #915 tem `tests/scenarios/quote-pa-alcada.scenario.mjs` com
147 linhas, incluindo o `CREATE TYPE public.quote_status` do segundo commit (`08afd58b1`), e a migration
`20261213010000_sic026_alcada_no_orcamento.sql`.

### Limpeza executada — 30 → 20 refs

Nove branches foram apagadas **depois** de o SHA ficar registrado em tag enviada ao remoto. Para cada uma o
script conferiu `git rev-parse origin/<branch>` == `git rev-parse refs/tags/<tag>` antes de chamar
`--delete`; nenhuma saiu sem essa igualdade:

| Branch apagada | Tag de arquivo no mesmo SHA |
|---|---|
| `claude/chore-etapa9-arquiva-14-migrations-superadas-261209-2330` | `arquivo/2026-12-13/etapa9-arquiva-14` (`6b409bf54`) |
| `claude/fix-sic051-idempotencia-edicao-261212-2100` | `arquivo/2026-12-13/sic051-2100` (`ef99846d2`) |
| `claude/feat-plb43-conciliacao-tripla-261212-2135` | `arquivo/2026-12-13/plb43-2135` (`776a55c0f`) |
| `claude/chore-etapa9-arquiva-superadas-rebase-261212-0410` | `arquivo/2026-12-13/etapa9-906` (`c1ec29d6b`) — é o SHA da #906 fechada |
| `claude/fix-sic026-alcada-orcamento-261213-0100` | `arquivo/2026-12-13/sic026-908` (`94bd659b3`) — #908 fechada |
| `claude/feat-doc05-bloqueio-emissao-token-261212-1700` | `arquivo/2026-12-13/doc05-889` (`23910ac97`) — #889 fechada |
| `claude/fix-plc24-ledger-13-migrations-efetivadas-261212-0350` | `arquivo/2026-12-13/plc24-905` (`091da85b9`) — #905 fechada |
| `claude/feat-edg12-retry-cor-vendedor-261212-0000` | `arquivo/2026-12-13/edg12-887` (`5ecd0e5bb`) — #887 fechada |
| `claude/feat-plb19-competencia-marca-261211-1200` | `arquivo/2026-12-13/plb19-883` (`896d87033`) — #883 fechada |

O estado final são **18 refs**: `main`, `computador_local`, `automation/inventario-estado` e `contexto`,
mais 14 branches com PR aberta (`#907`, `#911`–`#922`).

### Quarta passagem — as três refs que não são trabalho manual

Cada uma foi aberta e conferida antes da decisão:

| Ref | Por que não é trabalho a continuar | Prova |
|---|---|---|
| `automation/inventario-estado` | Gerada por `.github/workflows/inventario-estado-semanal.yml`, que abre PR própria (`head_branch: automation/inventario-estado`). `banco.json` e `edges.json` estão no **mesmo blob** da `main` (`6b1753ba2`, `aed05f033`); só `rotas.json` difere, porque a rotina regera na `main` e a branch espera PR. | `git rev-parse origin/automation/inventario-estado:<arquivo>` == `origin/main:<arquivo>` |
| `contexto` | Gerada pelo workflow `contexto.yml` a cada 10 min (`CONTEXTO_BRANCH: contexto`). O `README` da própria branch diz "não edite nem abra PR desta branch"; os 522 commits são histórico não relacionado, sem merge-base com a `main` (`fatal: no merge base`). O conteúdo é descartável por definição. | `git log -1 origin/contexto` = `chore(contexto): 3 fonte(s) regerada(s) @ main 98554cb` |
| `computador_local` | **Mesmo SHA** da `main` (`98554cb05`); zero commits à frente. | `git rev-parse origin/computador_local` == `origin/main` |

### Duas branches apagadas nesta passagem

| Branch | Estado | Tag de arquivo |
|---|---|---|
| `claude/feat-edg17-roteador-webhooks-entrada-261212-0202` | `43722708d`, 6 arquivos. Cinco são **blob idêntico** à nova `claude/feat-edg17-roteador-webhooks-261213-0745` (#919): `router.ts` (`392f5a5f7`), `router.test.ts` (`0bdb6537e`), `inbound-webhook-processor/index.ts` (`21494a833`), `edge-authz-manifest.ts` (`a4a66ca15`) e a migration `20261212030000_edg17_roteador_webhooks_entrada.sql` (`946a06de1`). O sexto é `config.toml`: a antiga tem o bloco do EDG-17 (`verify_jwt = false`) **e também apaga** os blocos de `mcp-server` e `e2e-cleanup` que entraram com o EDG-40 (#904) — é a versão regressiva. A nova tem o mesmo bloco do EDG-17 e preserva o EDG-40. | `arquivo/2026-12-13/edg17-roteador-entrada-261212-0202` |
| `dependabot/github_actions/github/codeql-action/autobuild-4.39.5` | `fc179acc8`. Contra a `main` só muda **uma linha** de `codeql.yml` e ela **vai para trás**: o autobuild voltaria de `915412ff2` (4.39.5) para `1bd86f2fd` (4.39.4) no meio das três steps que **precisam** do mesmo SHA (regra criada pela #557, `370a3ec29`). A `main` já está em 4.39.5 nas três. Não há bump pendente. | `arquivo/2026-12-13/dependabot-codeql-4.39.4` |

Regra 8 cumprida: nenhuma das duas virou PR nesta sessão; o bump de workflow fica registrado e arquivado.
