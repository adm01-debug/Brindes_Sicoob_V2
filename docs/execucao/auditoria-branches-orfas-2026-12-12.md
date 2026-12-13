# Auditoria de branches sem PR — prova byte a byte (12/12/2026)

Escopo: branches remotas de `adm01-debug/Brindes_Sicoob_V2` que estão à frente da `main` no histórico mas **não têm PR aberta**. Regra aplicada: nenhuma branch é declarada obsoleta por contagem de commits (squash esconde o commit original); só por **comparação de conteúdo**, arquivo por arquivo, contra a `main` de hoje (`6d8d0f45f`).

## Método

1. `git rev-list --count origin/main..origin/<branch>` → 25 branches com commits que o histórico da `main` não tem.
2. Dessas, 14 são `head` de PRs abertas (#932, #935–#947) e ficam fora desta auditoria.
3. Para as 9 restantes, listei os arquivos do patch proposto (`git diff --name-only origin/main...origin/<branch>`) e comparei o **blob** de cada um: `git rev-parse origin/main:<arquivo>` × `git rev-parse origin/<branch>:<arquivo>`. Blob igual é prova de conteúdo idêntico; blob diferente exigiu leitura do diff.

## Veredito — 9 branches, nenhum trabalho perdido

| Branch | Arquivos no patch | Idênticos à `main` | Diferentes | Veredito |
| --- | --- | --- | --- | --- |
| `claude/chore-sic022-status-medido-261213-1000` | 27 | 18 | 9 | **Incorporada e superada** |
| `claude/feat-edg17-roteador-webhooks-261213-0745` | 25 | 16 | 9 | **Incorporada e superada** |
| `claude/feat-edg12-cor-vendedor-261213-0700` | 19 | 10 | 9 | **Incorporada e superada** |
| `claude/feat-plb19-competencia-marca-261213-0710` | 13 | 10 | 3 | **Incorporada e superada** |
| `claude/feat-plb43-conciliacao-tripla-261212-0645` | 12 | 8 | 4 | **Incorporada**; a versão mais nova é a PR #932 (aberta) |
| `claude/fix-ledger-drift-conteudo-vazio-261213-0930` | 11 | 9 | 2 | **Incorporada e superada** |
| `claude/chore-encerra-p1-evidencia-lote1-261212-0147` | 7 | 6 | 1 | **Incorporada e superada** |
| `claude/feat-sic026-alcada-orcamento-261212-0650` | 3 | 2 | 1 | **Incorporada e superada** |
| `claude/feat-pla-t097-candidato-release-261213-0900` | 3 | 1 | 2 | **Incorporada e superada** |

### Por que "superada": as diferenças são sempre em arquivo volátil ou em versão pior

As diferenças se concentram nos mesmos arquivos, que mudam em **toda** rodada de trabalho e por isso nunca casam byte a byte entre uma branch antiga e a `main` de hoje:

- `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` — fila de lacunas, reescrita a cada varredura.
- `scripts/db/apply-sicoob-migrations.mjs` — registro de migrations aplicadas; cresce a cada migration nova.
- `docs/execucao/manifesto-ambientes.json`, `supabase/migrations_manifest.json`, `src/integrations/supabase/types.ts` — gerados.
- `deploy-sicoob-functions.yml`, `supabase/config.toml`, `_shared/edge-authz-manifest.ts`, `scripts/ci/verify-supabase-functions-published.mjs`, `scripts/db/.check-runtime-refs-allowlist.json` — allowlists que crescem a cada função nova.
- `supabase/migrations_archive/README.md` — índice do arquivo morto.

Duas diferenças eram **código de produto** e foram lidas linha a linha; em ambas a `main` é a versão superior:

| Arquivo | Branch antiga | `main` hoje | Quem é melhor |
| --- | --- | --- | --- |
| `supabase/migrations/20261211120000_plb19_competencia_marca.sql` | `user_id = auth.uid()` | `user_id = (SELECT auth.uid())` | **`main`** — a subconsulta é a otimização de initplan (avaliada uma vez por consulta em vez de por linha), aplicada depois na varredura de RLS |
| `supabase/functions/inbound-webhook-processor/index.ts` | `console.error` em `event_finish_failed` | `createStructuredLogger` + `getOrCreateRequestId` | **`main`** — log estruturado com `request_id` e `fn`, exigido pela política de observabilidade |

Ou seja: o trabalho dessas 9 branches **chegou à `main` por outras PRs** e, nos dois pontos em que a branch tinha algo diferente, a versão publicada é a melhor. Nenhuma exclusão é necessária agora; as branches podem ser apagadas quando as PRs que as superaram estiverem todas mergeadas, sempre com esta tabela como prova.

## As duas branches que não são trabalho de agente

| Branch | Commits à frente | Conteúdo | Situação |
| --- | --- | --- | --- |
| `contexto` | 532 | 100% dos commits são `chore(contexto): N fonte(s) regerada(s) @ main <sha> [skip ci]`, de autoria `contexto[bot]`; só toca `docs/contexto/**` | Branch de automação (regenera o contexto a cada push na `main`), histórico órfão por reescrita. **Não contém trabalho de produto.** |
| `automation/inventario-estado` | 1 | Só `inventario/estado/*.json` (`banco.json`, `edges.json`, `rotas.json`) | Branch de automação do inventário. Os arquivos já existem na `main` e são regenerados por `scripts/inventario/gerar-repo.mjs`. |

## Como repetir a medição

```bash
cd ~/projetos/Brindes_Sicoob_V2
git fetch -q --prune origin
for b in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin | grep -v -e origin/HEAD -e '^origin/main$'); do
  [ "$(git rev-list --count origin/main..$b)" != "0" ] && echo "$b"
done
# para uma branch específica:
git diff --name-only origin/main...origin/<branch> | while read f; do
  [ "$(git rev-parse origin/main:$f 2>/dev/null)" != "$(git rev-parse origin/<branch>:$f 2>/dev/null)" ] && echo "DIFERENTE $f"
done
```