# Auditoria de trabalho de agentes — 685 refs, 181 worktrees e 5 stashes

Medição de 14/12/2026. Responde à pergunta: *algum trabalho de agente de IA (completo ou parcial) existe apenas no disco ou em ref que não está na `main`?*

**Resultado: nenhum.** As 891 posições auditadas (660 refs arquivadas + 25 branches vivas + 181 worktrees + 5 stashes) não escondem código, UI, migration ou regra de negócio ausente da `main` ou de PR aberta.

## Método

Histórico não prova nada: squash e rebase trocam o hash do commit, e `git cherry`/ancestralidade dão falso negativo. A prova usada em toda a auditoria é **conteúdo**:

1. `git rev-parse <ref>:<caminho>` na branch e em `origin/main` — blob idêntico significa absorvido, ainda que em outro caminho.
2. Quando o blob difere e o caminho não existe na `main`: `git log -1 origin/main -- <caminho>` para separar *nunca existiu* de *existiu e foi removido ou renomeado de forma legítima*.
3. Para worktree: o conteúdo efetivo é `HEAD` **mais** a área de trabalho (`git status` por `hash-object` por arquivo). Arquivo novo de verdade é o que não existe na `main` de forma alguma — `[N]` (ausente) ou `[D]` (deletado pela branch). Arquivo meramente `[M]` (diferente) é drift de base e não prova trabalho perdido.
4. Para cada `[N]`/`[D]`, busca do equivalente funcional na `main` (outro nome, outro caminho, migration reeditada, `migrations_archive/`).

## 1. Branches no GitHub

`git ls-remote --heads origin` = **25 branches vivas**. `git branch -r` mostra 686 porque as outras 660 são refs de arquivo sob `refs/remotes/origin-arquivo/` (prefixos `apagadas-20261029/`, `soltos-20261130/`, `bundles/`, `copilot-20261129/`, `idx-*`, `snapshot-*`, `vigia/`). O glob `refs/remotes/origin/*` **não** casa esses refs — foi o que mascara o número real em inspeções anteriores.

### 25 vivas
4 absorvidas por conteúdo na `main`; 21 divergentes, e **todas as 21 têm PR aberta** (`gh pr list --state open` = 16 PRs + branches de trabalho em andamento). A única sem PR, `claude/chore-drift-deploy-edges-261214-1944` (EDG-55, PR #950 fechada em 13/12), está incorporada: `requiredFunctions` tem 102 entradas em `scripts/ci/verify-supabase-functions-published.mjs`, o teste `expect(requiredFunctions).toHaveLength(102)` acompanha, e `cleanup-notifications`/`quote-sync`/`sicoob-artwork-register` constam como `runtime: "source-only"` em `supabase/functions/_shared/edge-authz-manifest.ts`. O diff residual da branch é o documento de decisão `docs/pendencias/EDG-55-capacidade-esgotada-106-fontes-para-100-vagas.md`.

### 660 arquivadas
64 absorvidas por blob; 596 divergentes. Das 64, **44 não são ancestrais de `main`** — foram absorvidas por squash/reescrita, o que explica por que auditorias baseadas em histórico as marcavam como perdidas.

Dos 543 pares `[N]` (arquivo na branch, ausente na `main`): 44 têm blob idêntico sob outro caminho da `main`; dos 499 restantes, 122 já existiram na `main` (absorvidos e depois removidos ou renomeados legitimamente) e **130 nunca existiram**. Os 130 são, na totalidade: `.husky/_/*`, `deno.lock`, `graphify-out/**`, `reports/gaps/**`, `supabase/.temp/**`, `PLANO_100.md`, ~30 documentos de execução antigos, `scripts/qa/simular-*.py`, `scripts/deploy-edge-functions.mjs`, migrations de 09-11/2026 que são reedições de hardening já aplicadas, `src/routes/app-router.tsx` e `src/lib/error-reporter-bootstrap.ts`.

## 2. Worktrees locais (181)

154 não têm um único arquivo ausente da `main`. Os 27 restantes, com veredito:

| # | Worktree | Publicado | Arquivos novos | Veredito |
|---|---|---|---|---|
| 1 | `claude/feat-adm03-disparo-newsletter` | PR #996 | 6 | publicado — `send-newsletter`, `NewsletterSignupSection` |
| 2 | `claude/feat-adm26-secoes-cms-publico` | PR #991 | 0 | publicado |
| 3 | `claude/chore-fechar-adm05-adm09-doc54` | PR #1001 | 1 | publicado |
| 4 | `claude/infra-allowlist-migrations-aplicadas` | PR #985 | 1 | publicado |
| 5 | `claude/chore-auditoria-branches` | PR #1000 | 1 | publicado |
| 6 | `claude/infra-audit-log-rls-initplan` | PR #936 | 1 | publicado |
| 7 | `claude/fix-db25-realtime-quote-items` | PR #987 | 2 | publicado |
| 8 | `claude/feat-sic031-tela-campanha-orcamentos` | PR #984 | 1 | publicado |
| 9 | `claude/feat-sic031-campanha-no-orcamento` | PR #988 | 4 | publicado |
| 10 | `claude/feat-db12-sic006-rotacao-e-travas` | PR #986 | 0 | publicado |
| 11 | `claude/infra-schema-baseline-drift` | PR #1004 | 1 | publicado |
| 12 | `claude/chore-recupera-testes-orfaos` | PR #1002 | 2 | publicado |
| 13 | `claude/feat-plb13-campanha-no-orcamento` | PR #938 | 4 | publicado |
| 14 | `copilot/docs-lacunas-db43-sic051` | não | 0 ausentes | apenas docs locais; nenhum arquivo fora da `main` |
| 15 | detached (autosave, ahead 6) | não | 1 | `20261206050000_revoga_process_export_queue_v3.sql` → absorvido por `20261207180000_desativar_export_queue_v3.sql` |
| 16 | `claude/fix-edg56-testes-reais` | não | 2 | `[D]` — a branch **remove** dois testes; nada perdido |
| 17 | `claude/chore-doc24-remove-simulador-orfao` | não | 13 | `[D]` — remoção intencional do simulador órfão (DOC-24) |
| 18 | `claude/chore-edg55-reciclagem-vagas` | não | 1 | `20261213160000_plb18_arte_por_item.sql` → absorvido por `20261213170000_plb18_arte_por_item.sql` |
| 19 | `claude/fix-edg48-ping-mcp-real` | não | 1 | mesma migration de export_queue; absorvida |
| 20 | `claude/feat-sic140-isolamento-coop` | não | 1 | `[D]sicoob_rls_validation.sql` — script ad-hoc removido |
| 21 | `claude/tmp-restore-642` | não | 17 | `[D]public/reports/AUDIT_REPORT_*.md` — relatórios gerados |
| 22 | `claude/fix-orfas-655` | não | 1 | `..._revogar_public_get_industry_top_products.sql` → absorvido por `20261201210000_revogar_public_do_get_industry_top_products.sql` |
| 23 | `claude/infra-pipeline-entrega` | não | 56 | único ausente é `sicoob_rls_validation.sql` (artefato) |
| 24 | detached (ahead 2) | não | 5 | ADM-18 absorvido: `CouponRedemptionsPanel.tsx` + `20261207120000_cupom_resgate_atomico.sql` na `main` |
| 25 | `claude/feat-adm18-historico-de-cupom` | não | 5 | idem #24 |
| 26 | `claude/fix-comparador-edge-bearer` | não | 42 ausentes | 18 `AUDIT_REPORT_*`, 22 `tests/e2e/*` antigos, 4 migrations absorvidas, `TechniqueCard` presente em `src/components/products/customization/TechniqueCard.tsx` |
| 27 | `claude/fix-laco-notificacao-raiz` | não | 42 ausentes | mesmo conjunto do #26 |
| 28 | `claude/fix-sic021-verba-sem-autoatualizacao` | não | 20 ausentes | 17 `AUDIT_REPORT_*` + SIC-021 e alçada absorvidos por `20261207320000_sic021_verba_pa_sem_autoalteracao.sql`, `20261207390000_sic021_verba_pa_trilha_por_trigger.sql` e `20261207400000_alcada_superior_sem_ramo_aberto_a_todos.sql`, com as originais em `supabase/migrations_archive/2026-12/` |

## 3. Stashes (5)

Nenhum tem arquivo ausente da `main`:

- `arquivamento-14-reedicoes` — as 14 migrations estão em `supabase/migrations_archive/2026-12/` na `main`.
- `resíduo PLB-23 no worktree plb19` — superado pela branch plb23/PR #885.
- `WIP infra-pipeline-entrega` — deploy de edges, superado por EDG-55.
- `sic072-draft` — vazio.
- `WIP ADM-38 (atalho do BI)` — o documento está na `main`; o fix já foi commitado.

## 4. Os três candidatos que pareciam perda real

### 4.1 Kit builder — `src/lib/kit-builder/persistence.ts` e a guarda de saída
Só existiam no autosave `soltos-20261130/f1de7171c`. **Absorvidos por outra implementação**, não perdidos: a `main` grava o kit por `src/lib/kit-builder/custom-kit-payload.ts` (`buildCustomKitPayload(userId, kitState, kitQuantity)`, lendo estado vivo em vez de snapshot) e os dois gravadores — `src/hooks/useCustomKitPersistence.ts:101` e `src/hooks/useKitAutoSave.ts:125` — chamam o mesmo payload, que era exatamente o defeito que `persistence.ts` vinha corrigir. A guarda de saída existe em `src/lib/kit-builder/saida-da-tela.ts`, `src/lib/navigation/dirty-registry.ts`, `src/hooks/useUnsavedChangesGuard.ts`, `src/hooks/useScreenDirtyState.ts` e `src/components/routing/GlobalExitGuard.tsx`, com teste em `tests/pages/kit-builder-guarda-saida.test.tsx`. `docs/RECUPERACAO/kit-builder.md` registra a rejeição linha a linha.

### 4.2 EDG-55 (reciclagem de vagas de edge function)
Já na `main` — ver seção 1.

### 4.3 `MiniCart.tsx` e `CouponUsageHistory.tsx`
`src/components/cart/MiniCart.tsx` nunca existiu na `main`; o carrinho é coberto por `cart-utils/CartMobileSheet.tsx`, `CartTabsRich.tsx`, `CartActionsMenu.tsx` e `CartHeaderButton.tsx`. O histórico de cupom existe como `src/components/admin/CouponRedemptionsPanel.tsx`, com teste e com a migration `20261207120000_cupom_resgate_atomico.sql`.

## 5. Por que 596 refs "divergentes" não são perda

Divergência de blob é o estado esperado de qualquer branch antiga: a `main` evoluiu no mesmo arquivo depois dela. O que prova perda é arquivo **ausente** — e esse conjunto, medido nas 660 arquivadas (130 caminhos) e nos 27 worktrees, foi integralmente classificado acima: lixo de tooling, relatórios gerados, documentos de execução superados, migrations reeditadas e absorvidas, ou código presente na `main` sob outro caminho.

## 6. Conclusão

Nada a recuperar por esta frente. As PRs abertas (#984, #985, #986, #987, #988, #936, #991, #996, #997, #998, #999, #1000, #1001, #1002, #1004) são o trabalho dos agentes que ainda não chegou à `main`, e estão publicadas — não dependem de resgate. O que resta pendente no projeto é decisão de negócio ou regra 8 (migration/workflow), não trabalho perdido.