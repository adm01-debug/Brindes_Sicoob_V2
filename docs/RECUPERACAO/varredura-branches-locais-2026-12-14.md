# Varredura de trabalho de outros agentes — branches locais e PRs fechadas

Data da medicao: 14/12/2026. `origin/main` medido: `88742ea9c`.
Metodo: para cada branch, `git cherry origin/main <branch>` (separa commit aplicado de nao aplicado) e
comparacao blob a blob (`git rev-parse <branch>:<path>` vs `git rev-parse origin/main:<path>`) — nunca por
nome de branch, titulo de PR ou commit.

Objetivo: garantir que nenhum trabalho de agente de IA (completo ou parcial) ficou descartado.

## 1. Branches locais

- `git worktree list` → 179 worktrees; `git branch --list` → 163 branches locais.
- `git cherry` → **113 branches** com pelo menos um commit nao aplicado na `main`.
- Varredura blob a blob desses commits → **220 arquivos** cujo blob diverge da `main`.
- Desses, **210** sao docs, testes ou scripts ja superados por trabalho posterior (mesmo assunto, versao
  mais nova na `main`).
- **17 arquivos** unicos apareceram como ausente/divergente e precisaram de veredito individual:

| # | Branch de origem | Arquivo | Veredito |
|---|---|---|---|
| 1 | `pr701` (PR #701, CLOSED 08/12) | `src/components/cart/MiniCart.tsx` | ABSORVIDO por versao superior: o componente nao existe mais na `main`; `CartHeaderButton.tsx:319-342` faz o que ele fazia |
| 2 | `pr701` | `src/components/coupon/CouponUsageHistory.tsx` | ABSORVIDO: substituido por `CouponRedemptionsPanel.tsx`, renderizado em `CouponManager.tsx:207` |
| 3 | `pr701` | `src/hooks/useCouponRedemptions.ts` | ABSORVIDO: leitura de resgate vive em `CouponRedemptionsPanel` sobre `coupon_redemptions` |
| 4 | `pr701` | `supabase/migrations/20261205140000_historico_de_uso_de_cupom.sql` | SUPERADO por `20261207120000_cupom_resgate_atomico.sql` (RPC `redeem_coupon` com 5 args, atomica) |
| 5 | `pr701` | `tests/components/CouponInput.desconto.test.tsx` | SUPERADO: `tests/components/cart/CouponInput.test.tsx` + `tests/p0/alcada-desconto-real.test.ts` + `tests/rls/redeem-coupon-execute.test.ts` cobrem o mesmo terreno |
| 6 | `claude/feat-adm36-37-dossie-pdf-link-261129-2330` | `tests/bi/dossie-export-e-compartilhar-ligados.test.ts` | **RECUPERADO** — ver secao 3 |
| 7 | `claude/recover-bi-stack-261119-0230` | `tests/hooks/bi/useClientBI.test.ts` | SUPERADO: a `main` tem `tests/hooks/bi/useClientBI.test.tsx`, mais novo, cobrindo `calculateTopCategories` |
| 8 | `importado/local/hermes-workspaces__execucao-plano-20260928` | `src/services/encryption.ts` | **DESCARTADO POR SEGURANCA** — ver secao 4 |
| 9 | `importado/local/hermes-workspaces__chat-docgoal-272703` | `AUDITORIA.md` (1135 linhas) | ABSORVIDO: `docs/execucao/auditoria-planejamento-2026-10-13/local-AUDITORIA.md` |
| 10 | `importado/local/hermes-workspaces__chat-docgoal-272703` | `PLANO_100.md` (835 linhas) | ABSORVIDO: `docs/execucao/auditoria-planejamento-2026-10-13/local-PLANO_100.md` |
| 11 | `sonda/ci-261206-1900` | `.github/workflows/zz-sonda-check.yml` | OBSOLETO: workflow de 3 linhas com `run: echo sonda`, criado para medir fila de CI. Nenhuma regra de negocio |
| 12 | `claude/feat-sic031-*` / #987 | `scripts/qa/check-realtime-coverage.mjs` + JSON + doc + teste + 2 migrations | COBERTO por PR aberta: **#987** `claude/feat-db25-realtime-quote-items-e-guard-261216-2110` |
| 13 | 3 branches | `migrations_archive/2026-12/20261202160000_verba_pa_sem_autoatualizacao_e_trilha_do_ajuste.sql` | ARQUIVADO na `main`; a regra vive em `20261207320000_sic021_verba_pa_sem_autoalteracao.sql` + `20261207390000_sic021_verba_pa_trilha_por_trigger.sql`, e o banco tem `salvar_verba_pa`, `registrar_ajuste_verba_pa`, `trg_registrar_ajuste_verba_pa_ins/upd` |

Nenhum arquivo de codigo de producao (`src/**`, `supabase/functions/**`) ficou ausente da `main` sem veredito.

## 2. PRs fechadas sem merge (24)

Todas fechadas entre 12 e 13/12/2026. Veredito por PR, comparando conteudo:

| PR | Assunto | Veredito na `main` |
|---|---|---|
| #896 | SIC-051 idempotencia na edicao do orcamento | ABSORVIDO: `QuoteService.ts:315-327` usa `update_quote_atomic_idempotent_attested`; migrations `20261212250000` e `20261212260000` |
| #895, #914 | PLB-43 conciliacao tripla | ABSORVIDO: `src/lib/sicoob/budgetCloseBlockers.ts`; migrations `20261212240000` e `20261212290000` |
| #908, #915 | SIC-026 alcada do PA no orcamento | ABSORVIDO: `20261213010000_sic026_alcada_no_orcamento.sql` + `20261213160000_sic026_unificar_alcada_do_orcamento.sql` |
| #887, #916 | EDG-12 cor por vendedor + retry | ABSORVIDO: `supabase/functions/retry-quote-bitrix-sync/index.ts` + `20261212020000_edg12_cron_retry_bitrix.sql` |
| #883, #917 | PLB-19 competencia de marca | ABSORVIDO: `supabase/migrations/20261211120000_plb19_competencia_marca.sql` |
| #901, #919 | EDG-17 roteador de webhooks de entrada | ABSORVIDO: branch `...-261213-0745` tem **zero** arquivo divergente da `main`; `inbound-webhook-processor/index.ts` na `main` |
| #889 | DOC-05 bloqueio de token por IP | COBERTO por PR aberta **#992** |
| #938, #983 | PLB-13 campanha no orcamento | COBERTO por PR aberta **#988** (e tela em **#984**) |
| #941 | DB-25 realtime quote_items | COBERTO por PR aberta **#987** |
| #980 | Favoritos: link da notificacao abre o filtro | ABSORVIDO: `useFavoritesUrlIntent.ts`, `FavoritesSortBar.tsx`, `FavoritesPage.tsx` na `main`; branch remota apagada |
| #905, #921 | PLC-24 ledger de migrations | ABSORVIDO como pratica: `docs/execucao/manifesto-ambientes.json` + `scripts/db/apply-sicoob-migrations.mjs` seguem essa regra |
| #906, #925 | Etapa 9: arquivar migrations superadas | ABSORVIDO: `supabase/migrations_archive/2026-12/` existe na `main` e ha teste de imutabilidade |
| #922, #911, #912 | docs de medicao (SIC-022, PLA-T097, P1 lote 1) | ABSORVIDO: `docs/execucao/encerramento-lacunas-p1-2026-12-12.md` e os indices refletem as medicoes |
| #950 | EDG-55 reciclagem de 4 vagas de edge | FECHADA sem merge; assunto e operacao em producao (publicar/despublicar edge), nao codigo. Nao ha codigo perdido |

## 3. O que foi efetivamente recuperado

`tests/bi/dossie-export-e-compartilhar-ligados.test.ts` (ADM-36/ADM-37) — unico trabalho com valor ainda nao
presente na `main`. Recuperado com uma adaptacao: a `main` passou `expiresInDays` a vir da constante
`DIAS_DE_VALIDADE` (`ShareDossierButton.tsx:20,52`), entao a assercao checa o campo e nao o literal `7`.
Trava quatro regressoes: os dois botoes renderizados no BI, a edge `bi-share-dossier` no workflow de deploy e
na catraca de publicacao, e o contrato `POST` real do botao.

## 4. Descartado por seguranca — `src/services/encryption.ts`

99 linhas, AES-GCM 256 + PBKDF2 100k, criadas para "proteger PII antes de gravar" (P2 da auditoria de
24/09/2026). **Nao foi ligado, e nao deve ser.**

- `protectPII`/`revealPII` leem a chave de `import.meta.env.VITE_APP_ENCRYPTION_KEY`, que o Vite embute no
  bundle publico: qualquer visitante le a chave e descriptografa tudo.
- Ha fallback hardcoded `"sicoob-fallback-secret-2026"` quando a env falta — pior ainda, porque o segredo
  fica no proprio codigo.
- Criptografia no cliente com segredo no cliente nao protege PII de ninguem; da falsa sensacao de protecao e
  ainda pode mascarar campo que deveria ser filtrado por RLS.
- Nenhum arquivo da `main` nem de qualquer branch importa esse modulo (verificado com `git grep`): o proprio
  autor nao chegou a usa-lo.

Caminho correto para o objetivo original (proteger PII em repouso) e server-side: `pgcrypto`/`pgsodium` na
coluna, ou criptografia dentro de edge function com segredo em secret do Supabase. Isso exige DDL em producao
— fica como decisao do dono, registrada em `docs/pendencias/`.

## 5. Como repetir a medicao

```bash
# 1. branches com commit nao aplicado
git cherry origin/main <branch> | grep '^+'

# 2. prova blob a blob (nunca por nome de branch)
git rev-parse origin/main:<path>; git rev-parse <branch>:<path>

# 3. PRs fechadas sem merge: comparar o assunto, nao o titulo
gh pr list --state closed --limit 100 --json number,mergedAt,headRefName
```

## 6. Stashes e worktrees sujos

Trabalho que existe so no disco e o mais fragil de todos (some com `worktree remove` ou `stash drop`).

### Stashes (5)

| Stash | Conteudo | Veredito |
|---|---|---|
| `stash@{0}` | arquivamento de 14 migrations + `migrations_archive/README.md` | ABSORVIDO: `supabase/migrations_archive/2026-12/` existe na `main` com README e teste de imutabilidade |
| `stash@{1}` | `OrderLogisticsTab.tsx` + `OrderDetailPage.tsx` — `OrderDestinationDistributionCard` e `cooperativeId` | ABSORVIDO: `OrderLogisticsTab.tsx:13,121` na `main` |
| `stash@{2}` | WIP antigo de `sicoob-seed-debug` e contrato de edge (906/2033 linhas) | SUPERADO: `sicoob-seed-debug` e a allowlist de edges foram refeitos por EDG-55/DB-12 |
| `stash@{3}` | `tests/components/mockup/art-upload-passa-pelo-scanner.test.tsx` (98 linhas, SIC-072) | ABSORVIDO: o teste existe na `main` e `ArtFileUpload.tsx:69-89` envia por `secure-upload` |
| `stash@{4}` | 2 linhas em `docs/pendencias/FE-001-*.md` | ABSORVIDO: #989 fecha o FE-001 com a auditoria de stashes |

### Worktrees com sujeira (9 de 179)

- `drifted`, `csvrecon2`, `campw`, `qa52b` — os arquivos de codigo sujos (`OrderPilotApprovalsTab.tsx`,
  `useOrderPilotApprovals.ts`, `SelectedItemsBadges.tsx`, `src/index.css`, `bi-share-dossier/contract.ts`)
  sao **byte a byte iguais** a `origin/main`: sao o rascunho que virou PR mergeada (PLB-18, PLB-13, VAR-224).
- `rev-comparador-edge` (253 arquivos), `rev-fix-laco-notificacao-raiz-` (230), `sic021` (110), `aud3` (32),
  `pr681` (95) — working tree carrega versao **anterior** a `main`. Exemplo decisivo: `useIPValidation.ts`
  nesses worktrees tem `fail-open` e `api.ipify.org` (pre-PLC-38), enquanto a `main` tem `fail-closed` e
  `fetchVisitorInfo()` resolvido no servidor. Sao estados pre-merge, nao trabalho pendente.
- **Nenhum arquivo sujo ficou ausente da `main`** (`AUSENTE_NA_MAIN` = 0 nos 9 worktrees).

## 7. Conclusao

Nenhum trabalho de agente de IA ficou descartado neste repositorio:

- 1 teste recuperado (ADM-36/37) neste par de PRs;
- 1 modulo descartado por seguranca, com motivo escrito (`src/services/encryption.ts`);
- 1 workflow de sonda obsoleto (`zz-sonda-check.yml`, `run: echo sonda`);
- todo o resto: absorvido por versao mais nova, arquivado, ou coberto por PR aberta (#984, #987, #988, #992).
