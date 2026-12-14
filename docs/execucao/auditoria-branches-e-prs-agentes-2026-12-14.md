# Auditoria de branches e PRs de outros agentes — 2026-12-14

Medição feita com `origin/main` em `88742ea9c`. Nada foi apagado nesta rodada: branch ou PR de
outro agente só sai do repositório com prova byte a byte **e** autorização do dono.

## Método

| Critério | Comando |
| --- | --- |
| Posição da branch | `git rev-list --count origin/main..<ref>` e `..origin/main` |
| Conteúdo por arquivo | `git rev-parse <ref>:<path>` comparado com `origin/main:<path>` |
| Autoridade do arquivo | `git diff-tree --name-only` em cada commit exclusivo da branch |
| Conflito entre PRs | `git merge-tree --write-tree <ref-a> <ref-b>` |

Um arquivo só é considerado "incorporado" quando o **sha do blob** é igual ao da `main`. `git log --all`
e o histórico de PR não servem para isso: squash reescreve o commit e esconde o conteúdo.

## 27 branches remotas — classificação

### Incorporadas, sem trabalho exclusivo (6)

| Branch | Prova |
| --- | --- |
| `origin/computador_local` | 0 commits à frente; diff contra `main` vazio |
| `origin/claude_pink/ecstatic-bardeen-9w114x` | aponta para o mesmo commit da `main` (`88742ea9c`) |
| `origin/contexto` | diff contra `main` vazio (refs do bot de contexto) |
| `origin/claude/chore-drift-deploy-edges-261214-1944` | 7/7 arquivos com blob idêntico na `main` (era a #950, fechada) |
| `origin/claude/fix-carrinho-teclado-261213-1440` | 6/6 arquivos idênticos na `main` (#978 mergeada) |
| `origin/automation/inventario-estado` | branch da automação semanal `inventario-estado-semanal.yml`; os JSONs são regenerados, a `main` foi atualizada em `14a78ba26` |

### Trabalho vivo — PR aberta (6)

Nenhuma dessas branches é descartável: todas têm arquivo cujo blob **difere** da `main` e cujo último
autor é o próprio commit da branch (nenhum arquivo chegou por herança da `main`).

| PR | Branch | Arquivos | Estado medido |
| --- | --- | --- | --- |
| #984 | `claude/feat-sic031-tela-campanha-orcamentos-261216-1830` | 3 | `MERGEABLE`, CI verde |
| #985 | `claude/infra-allowlist-migrations-aplicadas-261216-1930` | 2 | `MERGEABLE`, CI verde |
| #986 | `claude/feat-db12-sic006-rotacao-e-travas-legadas-261216-2010` | 10 | `MERGEABLE`, **CI vermelho** |
| #987 | `claude/feat-db25-realtime-quote-items-e-guard-261216-2110` | 10 | `MERGEABLE`, **CI vermelho** |
| #988 | `claude/feat-sic031-campanha-no-orcamento-261216-2310` | 11 | `MERGEABLE`, **CI vermelho** |
| #936 | `claude/infra-audit-log-rls-initplan-261212-1830` | 1 | estado de merge indeterminado (branch parada desde 12/12) |

## Achados

### 1. #984 não aplica a coluna que ela mesma usa

A #984 (tela de campanha com orçamentos vinculados) lê e escreve `quotes.campaign_id`, mas:

- a migration que cria essa coluna está na **#988** (`20261213030000_plb13_campanha_no_orcamento.sql`);
- o registro dessa migration em `scripts/db/apply-sicoob-migrations.mjs` só existe na **#988**;
- a #984 **remove** a entrada antiga (`20261216200000_plb13_campanha_vinculo_orcamento.sql`, da #983 fechada) e **não** registra a nova.

Consequência se #984 entrar sozinha: a tela abre, o seletor de vínculo funciona, e todo vínculo falha em
runtime porque a coluna não existe no banco. **Ordem obrigatória: #988 antes de #984.**

### 2. #987 vermelha por script novo sem registro de automação

```
{"ok":false,"issues":["script sem registro/gatilho: scripts/qa/check-realtime-coverage.mjs"]}
```

O agente criou o script de cobertura de realtime e o teste, mas não o registrou na lista
`registrations` de `scripts/automation.config.json` — é o `doctor --static` que reprova. É trabalho
parcial, não defeito de código.

### 3. #986 e #988 vermelhas no setup do banco do runner, não no código

As 7 falhas são `contract-guard-postgres.scenario.mjs:50:18` e `notification-guard-postgres.scenario.mjs:48:30`
— as duas linhas são `client.connect()` seguido do bloco que cria os papéis `anon`/`authenticated`/`service_role`
e o schema de prova, **antes** de qualquer asserção. A mesma run derruba `supabase-sql-client.scenario.mjs`
em 5 casos, arquivo que nenhuma das duas PRs toca.

Medições que descartam causa no código das PRs:

- `sha256` das migrations novas confere com o registrado no manifesto (#988 `837d2b00…`, #986 `4b3caa5c…`),
  então não é hash divergente;
- ambas adicionam **uma** entrada no array `TARGETS`, não alteram a estrutura do lote nem o bloco
  `$sicoob_contract_guard$`.

Conclusão medida: falha de ambiente de teste (Postgres do runner), não defeito das branches. Precisa de nova
execução para confirmar, e a #985 não é pré-requisito — a hipótese inicial de allowlist foi descartada.

### 4. #985, #986, #987 e #988 colidem entre si

`git merge-tree` entre os pares:

| Par | Resultado |
| --- | --- |
| #985 × #986 | conflito em `scripts/db/apply-sicoob-migrations.mjs` |
| #985 × #987 | conflito em `scripts/db/apply-sicoob-migrations.mjs` |
| #985 × #988 | conflito em `scripts/db/apply-sicoob-migrations.mjs` |
| #986 × #987 | conflito em `scripts/db/apply-sicoob-migrations.mjs` |
| #986 × #988 | conflito em `scripts/db/apply-sicoob-migrations.mjs` |
| #987 × #988 | conflito em `scripts/db/apply-sicoob-migrations.mjs` |
| #984 × qualquer uma | limpo |
| #936 × qualquer uma | limpo |

O conflito é sempre o mesmo array de alvos (`TARGETS`) e a resolução é acumular as entradas, mas cada merge
subsequente precisa rebase + nova validação. **Fila de merge: #985 → #988 → #984 → #987 → #986 → #936.**

### 5. #936 traz uma migration que nada aplica

A #936 muda **um único arquivo**: `supabase/migrations/20261213020000_audit_log_partitions_rls_initplan.sql`.
Não há entrada correspondente em `scripts/db/apply-sicoob-migrations.mjs` (medido: `sha256` do arquivo é
`f7dba5c593accbd0…` e não existe nenhuma linha `file: "…20261213020000…"` no manifesto da branch).
Funcionalmente a correção de initplan jamais chega ao banco por `--apply`; a PR fica bonita e inerte.
Se for mergeada, precisa de entrada no manifesto com o `sha256` real.

### 6. As PRs fechadas não perderam trabalho

| Fechada | Aberta que absorveu | Prova |
| --- | --- | --- |
| #938 (PLB-13 no orçamento) | #988 | 10/10 arquivos com blob idêntico |
| #941 (DB-25 realtime) | #987 | 4/4 arquivos com blob idêntico |
| #983 (vínculo de campanha) | #984 | 2/3 idênticos; `campaignService.ts` e o manifesto são superconjunto na #984; a migration `20261216200000` (923 bytes, só coluna + índice) é **subconjunto** da `20261213030000` da #988 (517 linhas: mesma coluna + índice + 3 funções + 2 gatilhos + `save_quote_atomic` reescrita) |

## O que não foi feito aqui

- Nada foi apagado — as 6 branches incorporadas continuam no remoto.
- Nenhuma correção foi aplicada nas #984–#988/#936: são branch de outro agente, com migration (regra 8), e a
  regra de convivência proíbe escrever nelas.
- `origin/contexto` e `origin/computador_local` não foram removidas.