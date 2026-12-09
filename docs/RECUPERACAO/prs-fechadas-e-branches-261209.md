# PRs fechadas sem merge e branches remotas — triagem 2026-12-09

Objetivo: nenhuma PR fechada nem branch remota pode carregar trabalho de agente que
exista apenas ali. Método aplicado em duas camadas.

**Camada 1 — delta real.** Para cada PR fechada sem merge, comparar o head com a `main`:

- `git rev-list --count origin/main..<head>` = 0 → o head é ancestral da `main`, nada exclusivo.
- `git diff origin/main...<head>` vazio com merge-base diferente → os commits da PR têm a mesma
  árvore do ponto de divergência (o agente mergeou a `main` e ficou com a versão dela).
- Caso contrário, medir linha a linha: cada linha adicionada pela PR existe na `main`?

**Camada 2 — equivalente funcional.** Quando o delta não está na `main`, procurar se outra
implementação (mais nova) faz o mesmo. Só isso explica descartar a PR.

## Resultado das 47 PRs fechadas sem merge

| Grupo | PRs | Conclusão |
|---|---|---|
| Head já ancestral da `main` (nada exclusivo) | #696, #629, #585, #535, #525, #526, #527, #524 | o conteúdo entrou na `main` por outro caminho |
| Delta medido ≥ 95% presente na `main` | #790, #784, #776, #713, #630, #622, #621, #620, #617, #605, #600, #570, #610, #602, #609, #569, #458, #459, #460, #462, #394, #416 | absorvido; a diferença é evolução normal da `main` |
| Merge commit descartou a mudança no head | #708, #724 | ver abaixo |
| Dependabot de action/npm | #558, #556, #419, #417, #552 | a `main` fixa as actions por **SHA** (`github/codeql-action@1bd86f2f...`) e já tem o bump; tag móvel é mais fraca que pin |
| Substituída por implementação superior | #701, #656 | ver abaixo |
| Já resolvida por outro artefato | #392, #547 | ver abaixo |
| Sonda temporária de CI | #741 (`zz-sonda-check.yml`) | arquivo de diagnóstico, nunca foi produto |
| Mergeada durante a auditoria | #789 (`20261207360000_doc34_...`) | entrou na `main` em `878f18daf` |

### #701 — histórico de uso de cupom (ADM-18)

A PR criava `coupon_redemptions` + RPC `redeem_coupon` na migration `20261205140000_historico_de_uso_de_cupom.sql`
(140 linhas) e o painel `CouponUsageHistory.tsx`. A `main` tem o mesmo assunto em
`20261207120000_cupom_resgate_atomico.sql` (136 linhas) — **dois dias mais nova**, com RLS mais restritiva
(`REVOKE ALL ... FROM anon`) — e o painel `CouponRedemptionsPanel.tsx`, consumido por
`CouponManager.tsx:207`, com busca, skeleton, erro com retry e tradução da origem do resgate
(`cart`/`quote`/`order`/`manual`). `CouponInput.tsx` da `main` já aplica cupom pela RPC com mensagens
em português, e `CartHeaderButton.tsx:331-342` mostra o desconto aplicado. Nada a recuperar.

### #656 — simulador pré-carrega o orçamento

A PR corrigia o payload de "Criar Orçamento a partir desta Simulação" para `simulationData`. A `main`
**já faz isso**: `ProductPriceSimulator.tsx:344-356`, `QuantityPriceCalculator.tsx:74-80` e o consumidor
`useQuoteInitialization.ts:361-363` (`state.simulationData` com `product`, `quantity`,
`personalizations`). Absorvida.

### #708 — matriz de lacunas

Alterava 28 linhas de `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (status de
FE-005, FE-010, FE-110, FE-130, DB-22, QA-62, QA-65, FE-081, FE-082, DOC-52, FE-016, FE-032, FE-043,
FE-051, FE-062, FE-083, FE-085, FE-091, FE-093, FE-096). O próprio commit de merge da PR diz
"a matriz de lacunas fica com a versão da main" — o agente descartou a mudança dele. O único item que
ficou desatualizado na `main` era **FE-005** ("criação/edição seguem sem rota"), que passou a ter rota
nesta PR (ver `orfaos-refs-arquivadas.md`); a linha foi corrigida junto.

### #724 — teto de LCP do Lighthouse

Subia `largest-contentful-paint` de 2600 para 2800. A `main` reestruturou a configuração em
`assertMatrix`: `/login` exige `error` em 2600 (a rota que importa) e as demais ficam em `warn` com teto
6000. Resultado equivalente ou mais permissivo, com o teto rígido preservado na página de entrada.

### #392 — `DROP FUNCTION` de `cleanup_old_notifications`

A `main` tem o mesmo `DROP FUNCTION IF EXISTS` em duas migrations dedicadas:
`000_notification_functions_replay_guard.sql:26` e `20260301000000_fix_cleanup_old_notifications_drop.sql:13`.
Refazer dentro de `004_notification_functions.sql` (migration já aplicada em produção) não teria efeito.

### #547 — `Uint8Array<ArrayBuffer>` no web-push

Mudança de anotação de tipo para agradar `deno check`. O contrato Deno do CI
("Contratos das Edge Functions (Deno)") **passa** com o código atual da `main`; a mudança não tem efeito
funcional.

## Branches remotas

Restaram **23 branches remotas** (as 682 foram mergeadas ou arquivadas nas sessões anteriores, com o
conteúdo preservado em `refs/remotes/origin-arquivo/*` e `refs/tags/arquivo/*`). Varredura por arquivo
**novo** que não existe na `main`:

| Branch | Arquivos novos | Situação |
|---|---|---|
| `claude/feat-adm18-historico-de-cupom-261205-1537` | `CouponUsageHistory.tsx`, `useCouponRedemptions.ts`, migration `20261205140000` | substituída (#701 acima) |
| `claude/fix-doc34-republica-rls-261209-0230` | migration `20261207360000_doc34_relatorio_mensal_republicado_sem_typo.sql` | PR #789 mergeada (`878f18daf`); a migration está na `main` |
| `copilot/feat-edicao-produto-catalogo-261209-0245` | `AdminProductFormPage.tsx`, este doc | PR #792 mergeada (`8238efb7e`) |

As outras 20 branches não têm nenhum arquivo novo ausente na `main`.

## Branches locais

Segunda camada da varredura (2026-12-09): as branches que existem **só no disco** de
`~/projetos/_worktrees/Brindes_Sicoob_V2/`, nunca pushadas.

**Universo:** 476 branches locais com commits à frente da `main`; 262 delas com algum arquivo novo.

**Método:** para cada branch local sem `origin/<mesma branch>`, procurei tag remota
`arquivo/*` com o mesmo nome (`/` → `-`). Tag remota = conteúdo preservado no GitHub.

| Grupo | Quantidade | Situação |
|---|---|---|
| Com tag remota `arquivo/*` | 457 | preservadas — nenhuma ação |
| Sem tag, arquivos idênticos na `main` | 13 | trabalho já incorporado — nenhuma ação |
| À frente do próprio remoto | 2 | commits extras já na `main` — nenhuma ação |

### As 13 sem tag (todas com o conteúdo na `main`)

Comparação de blob (`git rev-parse origin/main:<path>` vs `<branch>:<path>`), não de nome:

| Branch | Arquivos de produto | Veredito |
|---|---|---|
| `claude/feat-cms-portfolio-261206-1430` | `PortfolioItemsTab.tsx`, `PortfolioShowcase.tsx`, `usePortfolioItems.ts`, `PortfolioItemFormDialog.tsx`, 2 testes | blobs **idênticos** na `main` |
| `claude/fix-edg48-ping-mcp-real-261206-1940` | `connection-test-runner.ts` + teste | runner igual; o teste difere em comentário (a `main` registra a origem, a branch explica o protocolo) — sem efeito funcional |
| `claude/chore-resgata-edg09-creds-health-261208-1124` | `expert-chat/index.ts`, `external-db-bridge/index.ts`, teste de creds | blobs **idênticos** |
| `claude/feat-edg38-compartilhar-dossie-261206-1935` | `BusinessIntelligencePage.tsx` | blob **idêntico** |
| `claude/fix-db34-revoga-export-stub-261206-0450` | migration `20261206050000_revoga_process_export_queue_v3.sql`, `SmartRecommendations.tsx` | blobs **idênticos** |
| `claude/fix-db35-anon-execute-271207-1940` | migration `20261207340000_db35_...`, runner | migration na `main`; runner da `main` é mais novo |
| `claude/fix-resgata-db35-anon-webhook-health-261208-1129` | a mesma migration DB-35 | duplicata da anterior |
| `copilot/chore-resgata-migrations-orfas-261208-2205` | migrations DB-35 e ADM-29, runner | ambas na `main` (PR #793) |
| `claude/chore-migration-duplicada-261208-1107` | `migration-ledger-baseline.json` | baseline da `main` mais novo |
| `claude/chore-registra-migrations-pendentes-261208-1120` | `apply-sicoob-migrations.mjs` | runner da `main` mais novo |
| `claude/chore-arquiva-501-branches-locais-261208-1148` | — | só docs |
| `claude/docs-vercel-equipe-nova-261208-1418` | — | só docs |
| `claude/fix-stubs-liga-mocks-261206-0200` | — | só docs |

### As 2 à frente do próprio remoto

`claude/fix-cron-notificacoes-401-261205-1930` e `claude/fix-plc34-csp-gate-pre-publicacao-261205-1900`
têm commits locais a mais. O conteúdo está na `main`: `scripts/verify-csp-producao.mjs` existe,
`supabase/config.toml` declara `verify_jwt = false` para `dispatch-notification-queue` e
`connections-auto-test`, e o teste que descobre endpoints de cron com segredo interno vive em
`tests/scenarios/operacoes-internas-seguras.mjs`. O diff contra a `main` só mostra **remoções**
(124 linhas em `automation.config.json`), porque a `main` é mais nova.

## Conclusão

Nenhuma PR fechada, nenhuma branch remota e nenhuma branch local carrega funcionalidade exclusiva
perdida. O único trabalho de produto resgatado nesta rodada foi a página de edição de produto
(`AdminProductFormPage`), ligada ponta a ponta e mergeada na PR #792. As duas PRs fechadas que chegavam
perto de ter conteúdo único (#701 e #656) foram implementadas na `main` por versões posteriores e
superiores.
