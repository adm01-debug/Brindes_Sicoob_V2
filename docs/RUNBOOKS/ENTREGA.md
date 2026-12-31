# Runbook — entrega em produção (Vercel, banco e edge functions)

Vale para toda mudança que chega ao cliente. O caminho é um só; atalho não é atalho, é incidente
adiado.

## Quem entrega o quê

| Camada | Como sobe | Quem dispara |
| --- | --- | --- |
| Front (Vercel) | push em `main` → build automático | merge |
| Banco (migrations) | `Pipeline de entrega` → job `entrega` | `workflow_dispatch` na `main` |
| Edge functions | mesma execução, depois do banco | `workflow_dispatch` na `main` |

**Banco antes de código é regra, não preferência.** Função publicada que lê coluna nova ainda não
aplicada quebra em produção. Por isso `entrega` aplica o ledger *e só então* publica as funções.

## Pré-voo automático (não dá para esquecer)

`.github/workflows/pipeline-entrega.yml` roda o job `dry-run` em **toda pull request**. Ele não
escreve nada: confere allowlist × repo × `verify_jwt`, manifestos de runtime e faz `--check` no
ledger de migrations. PR com contrato quebrado fica vermelha antes do merge.

## Entregar de fato

1. Confirme que a `main` está verde — a entrega parte dela e de nenhum outro ref
   (`validar-referencia` recusa qualquer coisa que não seja `refs/heads/main`).
2. Abra **Actions → Pipeline de entrega → Run workflow**, branch `main`, campo `confirmar` =
   `ENTREGAR` (literal; outra coisa aborta).
3. Acompanhe: `dry-run` → `entrega` (migrations, funções, sonda pós-deploy) → `verificar` (smoke do
   artefato de produção + CSP idêntica entre `_headers` e `vercel.json`).
4. Se `entrega` parar no ledger, **não repita às cegas**: leia qual migration falhou. O ledger é
   atômico, então o estado é conhecido — ou aplicou inteiro, ou nada.

## Gate do Vercel

`vercel.json` → `git.deploymentEnabled` desliga deploy para as branches de agente
(`claude*/**`, `copilot/**`, `codex/**`, `devin/**`, `dependabot/**`). Sem isso, cada push de agente
abre uma prévia, gasta cota de build e pode ser promovida por engano achando que é o artefato
revisado.

`scripts/check-vercel-deployment-gate.mjs` roda no CI e falha se um prefixo sumir ou voltar para
`true`. **Agente novo** = prefixo novo nessa lista, no mesmo PR que apresenta o agente.

## Quando a entrega falha

| Falhou em | Leitura | Ação |
| --- | --- | --- |
| `dry-run` | contrato de allowlist / ledger divergente | corrigir na branch, nova PR |
| `validar-referencia` | ref ou `confirmar` errado | rodar de novo, da `main`, com `ENTREGAR` |
| `Aplicar migrations` | migration rejeitada pelo banco | corrigir a migration; nunca editar a já mergeada |
| `Publicar funções` | allowlist × função ausente | `scripts/deploy/preflight-publicacao.mjs` local diz qual |
| `Sonda pós-deploy` | função publicada mas sem responder | rollback da função, e só então investigar |
| `verificar` | build de produção ou CSP divergente | front quebrado com banco novo: rollback da Vercel |

Ver também `CI_VERMELHA.md`, `MIGRATIONS.md` e `DATABASE_RESTORE.md`.
