# Auditoria zero-perda — worktrees órfãos e branches vivas (2026-12-09)

Objetivo: provar, item a item, que **nenhum trabalho de agente de IA ficou perdido fora da `main`** —
nem em branch remota, nem em worktree local órfão, nem em árvore de trabalho suja.

Método, em três camadas:

1. **Branch remota:** `git ls-remote --heads origin` (fonte real do remoto, sem os refs `origin-arquivo/*`
   do clone) e, para cada branch, `git diff --numstat <merge-base>..origin/<b>` + comparação de conteúdo
   arquivo a arquivo com `origin/main`.
2. **Worktree órfão:** para cada worktree em `~/projetos/_worktrees/Brindes_Sicoob_V2/`, as **linhas `+`**
   do diff `merge-base..HEAD` foram procuradas, uma a uma, no arquivo correspondente da `main`. Linha
   ausente = candidato a resgate; linha presente = trabalho já incorporado.
3. **Árvore suja:** `git status --porcelain` sem `??`, hash do arquivo em disco x `HEAD:<f>` x
   `origin/main:<f>`, para separar **edição local real** de ruído de checkout.

## 1. Branches remotas

| Branch | Veredito | Evidência |
| --- | --- | --- |
| `feat-adm18-historico-de-cupom` | já na `main`, versão superior | `main` tem `CouponRedemptionsPanel` + RPC `redeem_coupon` (migration `20261207120000`) + teste com 3 casos de desconto; a branch era a primeira versão (colunas `code/reference`, erros em inglês) |
| `feat-edg09-creds-health` | já na `main` | `expert-chat/index.ts`, `external-db-bridge/index.ts` e o teste de creds idênticos; o diff restante era **reversão** de correções mais novas |
| `fix-var202-alcada-superior` | já na `main` | passo "Simular teto de alçada superior" já em `ci.yml:153-154`; o resto era downgrade de `setup-node` |
| `chore-edg32-despublicar-verify-email` | 0 commits à frente | conteúdo já na `main` |
| `fix-cron-notificacoes-401` | 0 commits à frente | conteúdo já na `main` |
| `fix-plc34-csp-gate` | 0 commits à frente | conteúdo já na `main` |
| `computador_local` | 0 commits à frente | só falta o README que a #835 adicionou |
| `automation/inventario-estado` | dado gerado | `banco.json` e `edges.json` idênticos; só `rotas.json` difere |
| `tmp-restore-557` | preservada | bump do codeql do dependabot; a #557 segue aberta |
| `claude/ci-confirma-publicacao` (#833) | outro agente, verde | não tocada |
| `claude/docs-vercel-equipe-pro` (#834) | outro agente, verde | não tocada |
| `main` | — | `a6b3bbec2` |

## 2. Worktrees locais (83)

| Grupo | Worktrees | Veredito |
| --- | --- | --- |
| Conteúdo já na `main` | `sq-t035`, `sq-t044`, `plc47`, `plb09`, `h4`, `p638`, `p668`, `p671`, `p661`, `h6`, `seq-650`, `seq-689`, `seq-695`, `rb-650`, `rb-692`, `rb-585`, `plc03`, `p611`, `p585`, `plb09`, `p678`, `p650`, `fe100`, `doc11`, `bi739`, `bi745`, `bi744`, `auto` | linha a linha, todo símbolo adicionado (`esquecerChaveDeCriacao`, `haEdicaoPosteriorAoEnvio`, `carriersForUf`, `cotarFreteNoEspelho`, `verificar_acesso_por_ip`, `coverage-ratchet.mjs`) já existe na `main` |
| Reversão — não volta | `p629`, `p681`, `pr681`, `rb-681`, `r701`, `resgate`, `rev-fix-falha-de-consulta` | a `main` tem a versão **posterior**: `error-monitor` com `requireInternalService`/coluna `message`, `qa-block-monitor` completo (a branch tem o stub 410), `ProductMatchPage` com o tratamento novo de falha de consulta |
| Cópia de outra branch | `rb-681` | mesmo conteúdo de `p681` |

Conclusão: **nenhum arquivo de trabalho ficou só nos worktrees.** Todo arquivo tocado (`carriers-for-destination.ts`,
`quote-create-key.ts`, `FreightEstimator.tsx`, `useIPValidation.ts`, `coverage-ratchet.mjs`, as migrations
`20261203010000`, `20261206000100` e `20261204142300`) existe na `main`, e nenhum símbolo adicionado por
esses worktrees está ausente.

## 3. Árvores de trabalho sujas (5) — preservadas, não apagadas

| Worktree | Alterados | Edição local real | Situação |
| --- | --- | --- | --- |
| `rev-comparador-edge` | 253 | 205 | HEAD fora da `main`, estado de checkout interrompido |
| `rev-fix-laco-notificacao-raiz-` | 230 | 189 | idem |
| `sic021` | 110 | 84 | idem |
| `pr681` | 95 | 40 | 55 arquivos apagados localmente, nenhum commitado |
| `plc47` | 1 | 1 | doc de edge functions |

Nenhuma dessas edições foi commitada nem chegou a PR — são rascunhos de checkout. Ainda assim, **nada
foi apagado**: cada árvore foi congelada com `git stash create` e enviada ao remoto como tag
`arquivo/dirty-20261209/<worktree>`.

## 4. Preservação no remoto

- `arquivo/wt-20261209/<worktree>` — 83 tags, o `HEAD` de cada worktree.
- `arquivo/dirty-20261209/<worktree>` — 5 tags, as árvores sujas.
- `arquivo/20261205/<branch>` — 23 tags da auditoria anterior.

Ou seja: dos ~80 worktrees, nenhum commit e nenhuma linha ficou só no disco.

## 5. Lacunas fechadas (índice `2026-11-29`)

`ADM-18`, `EDG-38`, `EDG-09`, `VAR-202`, `PLB-09`, `DOC-05` e `QA-01` passaram a `RESOLVIDA` no
`indice-lacunas.csv`, com a evidência no arquivo: componente/rota/migration que prova a entrega.

## 6. Continua aberto (fora desta auditoria)

- #834 e #833 — PRs de outro agente, verdes, não mergeadas por esta sessão (regra 2).
- #557 — dependabot codeql, CI vermelha.
- `QA-17` — homologação (projeto Supabase de QA, secrets `E2E_SUPABASE_*`); decisão e custo do dono, já
  corretamente `BLOQUEADA_EXTERNA` em `docs/pendencias/QA-17-*.md`.
- `EXT-MIG-1` — **RESOLVIDO em 10/12/2026** (verificado ao vivo, produção `cfmzkthhgliqelozlmwu`, só
  leitura): migrations `20261130130000` (tabela `industry_recommendations`) e `20261202143000`
  (retenção de alerta em `workspace_notifications`) estão em `supabase_migrations.schema_migrations`;
  função `cleanup_workspace_notification_alerts` existe; cron `workspace-notification-alert-retention`
  ativo (`17 4 * * *`). O gap de 05/12 (`auditoria-pendencias-2026-12-05/README.md:622`) foi fechado
  por outro agente ou pelo `apply-sicoob-migrations.yml` entre 05/12 e 10/12; não precisa de ação.