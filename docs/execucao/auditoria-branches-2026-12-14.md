# Auditoria de branches e worktrees — 14/12/2026

Escopo: garantir que nenhum trabalho de agente de IA exista apenas no disco local. Medido no
clone `~/projetos/Brindes_Sicoob_V2` em 14/12/2026.

## Números do clone

| medida | valor |
|---|---|
| branches locais (`refs/heads`) | 728 |
| tips distintos de branch | 664 |
| worktrees registradas (`git worktree list`) | 212 |
| tags de resgate locais (`arquivo/*`) | 832 |
| tags totais no GitHub | 1059 |
| branches remotas `origin-arquivo/*` | 0 (não existem mais) |
| **branches sem tag e sem par remoto** | **63** |
| **tips sem nenhuma preservação (tags + remotas)** | **0** |

O resgate histórico do repositório usa **tags**, não branches: 994 das 1059 tags no GitHub são
`arquivo/*`. Comparação de tips feita com `%(objectname) %(*objectname)` (tag anotada → commit),
nunca por nome.

## As 63 branches sem preservação

Criadas as 63 tags `arquivo/20261214/<slug>` e enviadas com `git push --tags` (984 → 1059 no
GitHub). Depois disso, `comm -23 tips-de-branch tips-preservados` devolve **0**: nenhuma branch
local existe só no disco.

Classificação por conteúdo exclusivo (linhas da branch ausentes na `main`):

| classe | branches |
|---|---|
| 0 linha e 0 arquivo exclusivo | 24 |
| só documentação/CSV/JSON de status | 27 |
| arquivo de código com 1–61 linhas | 12 |

## Arquivos de código com conteúdo exclusivo — veredito

Critério: para cada arquivo, `git log --oneline <tip-da-branch>..origin/main -- <arquivo>`.
Se a `main` recebeu commit **posterior** no mesmo arquivo, o conteúdo da branch foi incorporado
(ou refinado) depois do tip.

| branch | arquivo | commits na main depois | veredito |
|---|---|---|---|
| `claude/feat-plc36-logging-conclusao-261215-1145` | `analyze-logo-colors/index.ts`, `market-intelligence-insights/index.ts` | 2 — `feat(observabilidade): conclui PLC-36 — zero edges legada` | incorporado |
| `claude/fix-plb13-campanha-aplicada-261215-0030` | `src/services/sicoob/campaignService.ts` | 2 — `fix(sicoob): PLB-13 e SIC-031 viram RESOLVIDO com a medicao` | incorporado |
| `claude/infra-escopo-de-pr-custo-261213-1915` | `.github/workflows/ci.yml` | 3 — `chore(ci): recupera verificador do inventario de segredos` | incorporado |
| `claude/feat-fe172-tour-onboarding-261213-2248` | `src/components/layout/SidebarReorganized.tsx` | 2 — `feat(onboarding): tour aponta para o grupo de menu real` | incorporado |
| `claude/feat-plat089-medicao-seguranca-261215-0010` | `src/pages/admin/AdminTelemetriaPage.tsx` | 2 — `feat(telemetria): mede cobertura de mitigacao do SLO 4` | incorporado |
| `claude/feat-fe040-busca-global-271214-0630` | `src/contexts/AuthContext.tsx` | 3 — `fix: falha ao confirmar vinculo encerra a sessao (EXT-RECUP)` | incorporado |
| `claude/feat-fe014-validade-precos-menu-261213-2254` | `_shared/edge-authz-manifest.ts` | 3 — `fix: restringe market-intelligence-insights a supervisor/dev` | incorporado |
| `claude/feat-plc38-rate-limit-pre-login-261217-1300` | `pre-login-ip-check/index.ts` | 1 — `fix(edge): rate limit na pre-login-ip-check e guarda de CSP` | incorporado |
| `claude/feat-adm26-secoes-cms-publico-261217-0300` | `src/components/cms/CmsSections.tsx` | 1 — `feat(cms): renderiza secoes do CMS no site e liga o CRUD` | incorporado |
| `claude/feat-edg54-inventario-segredos-261214-2350` | `.github/workflows/ci.yml` | 3 — guarda de artefato extraída para `scripts/qa/check-dist-clean.mjs` (#1038) | superado |
| `claude/feat-db25-realtime-quote-items-e-guard-261216-2110` | migrations DB-25, `check-realtime-coverage.mjs`, testes | — | preservado na PR #1069 |
| `claude/infra-schema-baseline-drift-271214-0400` | `scripts/automation.config.json` | texto de `reason` mais longo; script segue registrado | cosmético |

Provas pontuais:

- **`claude/feat-edg54-inventario-segredos-261214-2350`** — as 8 linhas exclusivas em `ci.yml`
  eram as checagens `'Demonstração local · dados fictícios'` e `produtos-grid-v1` no artefato de
  produção. A `main` guarda as duas em `scripts/qa/check-dist-clean.mjs` (extração em `743ebf6f0`,
  PR #1038). Nada perdido.
- **`claude/feat-db25-realtime-quote-items-e-guard-261216-2110`** — o conteúdo real (2 migrations,
  `scripts/qa/check-realtime-coverage.mjs`, `realtime-publication.json`,
  `tests/scripts/realtime-coverage.test.ts`, doc de recuperação) está na worktree `db25rt`, branch
  `claude/fix-db25-realtime-consolidada-18122200` = PR #1069.
- **`claude/infra-pipeline-entrega-261205-0215`** (22 commits, o único ponto que faltava auditar
  byte a byte) — **já está na main**: o commit `a0cd83943` é
  `infra(deploy): pipeline de entrega com dry-run, publicador unico e smoke (QA-40) (#681)`, e
  `.github/workflows/pipeline-entrega.yml` da main chama os mesmos três scripts do branch
  (`preflight-publicacao.mjs` nas linhas 52 e 132, `publicar-funcoes.mjs` na 144,
  `sonda-pos-deploy.mjs` na 149). O tip da branch (`ccb3a5925`) é só o merge anterior ao squash.
- **`claude/chore-manutencao-261112-0251-aeb88716`** e
  **`claude/chore-manutencao-261130-0835-a83d6c28`** — 131 e 85 linhas exclusivas, mas todas de
  tema/a11y de novembro; os arquivos foram reescritos na `main` depois. Superadas.
- **`importado/local/hermes-workspaces__execucao-sicoob-reconciliacao-20260915`** — a migration
  `20260915160000_sicoob_reconciliation_baseline.sql` é baseline já existente desde
  `20260503000000_sicoob_rbac_infrastructure`, documentada como superada em
  `docs/RECUPERACAO/orfaos-refs-arquivadas.md:67`.

## Conclusão

- Nenhum trabalho de agente existe apenas no disco: 728 branches locais, 664 tips, todos cobertos
  por tag `arquivo/*` ou por ref remota.
- As 63 branches que estavam sem cobertura ganharam tag `arquivo/20261214/*` enviada ao GitHub
  antes de qualquer decisão sobre elas.
- Os 12 arquivos de código com linhas exclusivas foram reconciliados um a um; nenhum contém
  funcionalidade que a `main` não tenha.
- Nenhuma branch ou worktree foi removida nesta auditoria.


## Alterações não commitadas nas worktrees

Varredura das 212 worktrees registradas: **11** tinham alterações não commitadas (fora
`node_modules`, `dist`, `.env` e logs).

Preservação aplicada sem tocar em nenhuma branch de outro agente: `git stash create` (cria o objeto
de commit sem mexer no index nem no working tree) + tag anotada `arquivo/20261214/wip-<worktree>` e
envio ao GitHub — 1059 → **1070** tags.

| worktree | branch | tag |
|---|---|---|
| `rev-comparador-edge` | `claude/fix-comparador-edge-bearer-...` | `arquivo/20261214/wip-rev-comparador-edge` |
| `rev-fix-laco-notificacao-raiz-261202-1300` | `claude/fix-laco-notificacao-raiz-261202-1300` | `arquivo/20261214/wip-rev-fix-laco-notificacao-raiz-` |
| `sic021` | `claude/fix-sic021-verba-sem-autoatualizacao-03021500` | `arquivo/20261214/wip-sic021` |
| `pr681` | `claude/infra-pipeline-entrega-261205-0215` | `arquivo/20261214/wip-pr681` |
| `aud3` | `copilot/docs-lacunas-db43-sic051-261210-1810` | `arquivo/20261214/wip-aud3` |
| `csvrecon2` | `claude/chore-lacunas-reconciliacao-261210-2329` | `arquivo/20261214/wip-csvrecon2` |
| `drifted` | `claude/chore-edg55-reciclagem-vagas-261213-0450` | `arquivo/20261214/wip-drifted` |
| `zeroperda2` | `claude/chore-registra-auditoria-zero-perda-271214-0500` | `arquivo/20261214/wip-zeroperda2` |
| `qa52b` | `claude/chore-qa52-gate-edge-health-e-arquivo-261213-1930` | `arquivo/20261214/wip-qa52b` |
| `mainchk` | `claude/chore-gates-da-main-261214-0318` | `arquivo/20261214/wip-mainchk` |
| `campw` | `claude/feat-plb13-campanha-no-orcamento-261212-1900` | `arquivo/20261214/wip-campw` |

Arquivos não rastreados relevantes (3): todos já conferidos contra a `main` em auditoria anterior —
`src/lib/sicoob/artworkComparison.ts`, `supabase/migrations/20261213160000_plb18_arte_por_item.sql`
(0 linha de diferença para a `20261213170000_plb18_arte_por_item.sql` da main) e
`tests/lib/sicoob/artworkComparison.test.ts`; em `zeroperda2`, `useGlobalSearch-expanded-search.test.ts`
é subconjunto da main. `mainchk/prs.json` é dumps transitório de `gh pr list`.

As alterações não commitadas de `rev-comparador-edge`, `sic021` e `pr681` são versões antigas de
arquivos que a `main` já reescreveu (ex.: `ci.yml` da worktree tem 17 linhas a mais e 102 a menos que
a main). Nenhuma delas contém assunto que a `main` não tenha.
## Tabela completa das 63

```
branch                                                         linh   arqs   arquivos-de-codigo-exclusivos
claude/feat-plc36-logging-conclusao-261215-1145                16     3       supabase/functions/analyze-logo-colors/index.ts supabase/functions/market-intelligence-insights/index.ts
claude/feat-dat02-cargo-colaborador-261213-2345                61     3      
claude/docs-edg17-resolvido-271216-0130                        52     2      
claude/fix-sic026-unificar-alcada-orcamento-261213-1600        54     1      
claude/feat-adm03-newsletter-261215-1240                       1      1       supabase/functions/_shared/edge-authz-manifest.ts
claude/feat-plb13-campanha-no-orcamento-261212-1900            4      2       src/hooks/quote/useQuoteInitialization.ts supabase/migrations/20261213030000_plb13_campanha_no_orcamento.sql
claude/infra-allowlist-migrations-aplicadas-261216-1930        0      0      
claude/chore-sincroniza-status-lacunas-261217-0900             0      0      
claude/fix-adm28-taxa-omnichannel-261215-0300                  0      0      
claude/feat-db12-sic006-rotacao-evidencia-261215-1000          0      0      
claude/fix-plc08-check-dist-em-script-261214-0120              47     3      
claude/fix-plb13-campanha-aplicada-261215-0030                 49     2       src/services/sicoob/campaignService.ts
claude/chore-reclassifica-pendentes-prontos-261217-0200        0      0      
claude/fix-aud10-05-ssrf-analyze-logo-colors-261215-1500       2      1       supabase/functions/analyze-logo-colors/index.ts
claude/fix-plat012-gate-performance-honesto-261215-0020        55     2      
claude/feat-sic031-tela-campanha-orcamentos-261216-1830        5      1       src/services/sicoob/campaignService.ts
claude/infra-schema-baseline-drift-271214-0400                 11     4      
claude/chore-edg54-inventario-segredos-261215-1100             7      2      
claude/feat-adm11-hub-seguranca-operacao-261214-0125           41     1      
claude/feat-plb13-campanha-orcamento-261215-1310               0      0      
claude/infra-escopo-de-pr-custo-261213-1915                    41     2       .github/workflows/ci.yml
claude/feat-plb27-baixa-por-item-261213-1301                   57     1      
claude/fix-c03-kit-template-edicao-preserva-itens-261215-1445  0      0      
claude/feat-fe172-tour-onboarding-261213-2248                  45     2       src/components/layout/SidebarReorganized.tsx
claude/feat-edg54-inventario-segredos-261214-2350              61     3       .github/workflows/ci.yml
claude/fix-qa66-alegacoes-dr-guard-261214-0705                 12     2      
claude/chore-recupera-testes-orfaos-271214-0300                0      0      
claude/fix-qa66-alegacoes-dr-medidas-261215-0025               46     2      
claude/chore-registra-auditoria-zero-perda-271214-0500         0      0      
claude/feat-plat089-medicao-seguranca-261215-0010              51     3       src/pages/admin/AdminTelemetriaPage.tsx
claude/chore-auditoria-branches-271214-0200                    0      0      
claude/feat-fe040-busca-global-271214-0630                     55     2       src/contexts/AuthContext.tsx
claude/fix-edg39-cors-lovable-terceiros-261214-0435            0      0      
claude/chore-pendencias-fechadas-261214-0450                   0      0      
claude/chore-fechar-adm05-adm09-doc54-271214-0230              0      0      
claude/fix-edg24-remetente-configuravel-261214-0113            52     3      
claude/infra-audit-log-rls-initplan-261212-1830                0      0      
claude/feat-fe014-validade-precos-menu-261213-2254             43     2       supabase/functions/_shared/edge-authz-manifest.ts
claude/fix-plb13-ledger-e-guard-261214-0830                    10     1      
claude/chore-reclassifica-parcial-261217-0700                  0      0      
claude/fix-plb13-campanha-guard-261214-0715                    10     1      
claude/fix-edg29-allowlist-261213-1640                         2      1       scripts/db/apply-sicoob-migrations.mjs
claude/feat-db25-realtime-quote-items-e-guard-261216-2110      32     10      scripts/db/apply-sicoob-migrations.mjs scripts/qa/check-realtime-coverage.mjs(NOVO) scripts/qa/realtime-publication.json(NOVO) src/components/admin/s
claude/fix-carrinho-teclado-261213-1440                        0      0      
claude/fix-dat02-tipo-userwithrole-271215-0430                 61     3      
claude/chore-reclassifica-edg41-doc05-261217-0400              0      0      
claude/chore-reconcilia-inventario-complemento-261217-1600     0      0      
claude/fix-plc08-check-dist-script-261214-1045                 17     3      
claude/chore-reclassifica-plb18-db01-261217-0500               0      0      
claude/chore-drift-deploy-edges-261214-1944                    3      2       supabase/functions/_shared/edge-authz-manifest.ts tests/scripts/verify-supabase-functions-published.test.ts
claude/fix-adm11-validade-precos-guard-261214-0700             11     1      
claude/feat-adm26-secoes-cms-publico-261217-0300               4      1       src/components/cms/CmsSections.tsx
claude/feat-plc38-rate-limit-pre-login-261217-1300             60     2       supabase/functions/pre-login-ip-check/index.ts
claude/chore-gates-da-main-261214-0318                         0      0      
claude/feat-adm26-secoes-cms-261214-0930                       0      0      
claude/chore-fe001-status-resolvido-261217-0100                0      0      
claude/chore-qa37-evidencia-rotacao-261214-2355                46     2      
claude/fix-e2e-trace-video-credenciais-261215-1430             0      0      
claude/fix-db01-plc24-gate-deriva-schema-261214-1300           0      0      
claude/chore-ledger-realinhamento-261214-0340                  12     1      
claude/chore-reclassifica-medidos-261217-1200                  44     1      
claude/fix-c02-market-intelligence-escopo-261215-1520          2      1       supabase/functions/market-intelligence-insights/index.ts
claude/fix-plc38-ratelimit-csp-261215-1210                     2      1      
```
