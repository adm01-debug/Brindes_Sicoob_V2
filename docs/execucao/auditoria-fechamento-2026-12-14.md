# Fechamento da auditoria de branches e PRs — 14/12/2026

Método: comparação de conteúdo por **sha de blob** (`git rev-parse <ref>:<path>` contra
`origin/main:<path>`), nunca por histórico, nome de branch ou título de PR. Um arquivo só é
considerado absorvido quando o blob é igual; quando difere, o identificador novo é procurado na
`main` com `git grep`.

## 1. Branches sem PR (5)

Nenhuma carregava trabalho exclusivo. Antes de remover, cada uma foi empurrada para
`refs/arquivo/absorbidas-20261213/<branch>` (recuperável com `git fetch origin 'refs/arquivo/*'`).

| branch | sha arquivado | situação |
|---|---|---|
| `claude/fix-db25-realtime-quote-items-261213-1900` | `30e9b7cdd` | 2 arquivos e as 2 migrations estão na #987, versão completa |
| `claude/chore-drift-deploy-edges-261214-1944` | `ac399b205` | 7/7 arquivos idênticos à main |
| `claude/fix-carrinho-teclado-261213-1440` | `a08622e62` | 7/7 idênticos (PLB-53 já na main) |
| `claude/feat-plb13-campanha-no-orcamento-261212-1900` | `4b2eb590f` | 10 arquivos estão na #988 |
| `claude/feat-sic031-orcamento-campanha-261216-1810` | `162c6ccde` | migration igual linha a linha à da #988; front na #984 |

## 2. PRs fechadas sem merge (20) — revalidadas

| PR | resultado |
|---|---|
| #914 / #895 (PLB-43 conciliação tripla) | na main: `listSettlementAudit`, `sicoob_budget_close_blockers`, `SettlementAuditCard`, `budgetCloseBlockers.ts` (2 a 3 arquivos cada) |
| #896 (SIC-051 idempotência) | na main: `update_quote_atomic_idempotent_attested` + `idempotencyKey` em `QuoteService.ts:322-419` |
| #980 (favoritos abre o filtro de queda de preço) | na main em versão mais completa (`intencao.onlyPriceDrops` + abre a primeira lista) |
| #925 (policies PLB-18/PLB-40 em initplan) | migrations já na main; a PR só trocava `auth.uid()` por `(SELECT auth.uid())` e foi fechada pela regra de migration imutável — **otimização não aplicada**, não é perda de função |
| #921 / #906 / #905 / #911 / #912 | manifesto/ledger/allowlist/índice: superados por versões posteriores |
| #983 / #950 / #941 / #938 / #917 / #916 / #915 / #908 / #901 | recuperadas por PRs posteriores (o próprio título diz "recupera #NNN") |

## 3. Achado de infraestrutura (não é perda de código)

`https://brindes-sicoob-v2.vercel.app` responde **HTTP 503** com `x-vercel-error: DEPLOYMENT_PAUSED`
(medido 14/12/2026 02:12 UTC). O deployment de produção está pausado no Vercel: o site está fora do ar
e o teste de cenário derrubava o CI de toda PR. O teste passa a reconhecer a recusa do publicador
(`DEPLOYMENT_DISABLED` e `DEPLOYMENT_PAUSED`) e pular com motivo explícito.

## 4. Segundo achado de infraestrutura: fila do Actions saturada (conta, não o repo)

Em 14/12/2026 02:26 UTC havia **56 runs `queued`** no repositório e nenhum `in_progress`, mesmo com
GitHub Status "All Systems Operational" e o runner self-hosted `vps-runner-…` online e ocioso. O repositório
é público (Actions gratuito), então não é cobrança de minutos.

Causa medida: a conta `adm01-debug` tem **33 runs `in_progress` em 15 repositórios diferentes**
(`Estoki_V2` 7, `Loggi_Flow_V2` 5, `Promo_Champions_V2.1` 4, `Zapp_Web_V2` 3, …), acima do limite de
concorrência do plano Free. Quando os 20 slots da conta estão ocupados, todo run novo dos outros repos
fica `queued` indefinidamente — inclusive as PRs deste repositório.

Consequência prática: PRs sem dependência de infra continuam paradas por falta de slot, e mergear sem
CI verde não é aceitável. Duas saídas: reduzir concorrência/jobs por workflow nos repos que mais disparam,
ou aumentar o plano da conta. Ambas são decisão do dono.
