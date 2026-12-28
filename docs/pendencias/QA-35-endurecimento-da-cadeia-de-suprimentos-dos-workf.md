# QA-35 — Endurecimento da cadeia de suprimentos dos workflows não iniciado

- Origem: G. Segurança (gitleaks / CodeQL / audit / dependabot / compliance) (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: um erro ou abuso em um workflow com segredos de produção não é detectado antes de rodar.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

as quatro ferramentas e a guarda nos jobs com secrets.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- NAO INICIADO

---

## Fechamento (auditoria 2026-12-24)

### O que já existia (conferido, não presumido)

| Ferramenta pedida pela ficha | Onde | Estado |
| --- | --- | --- |
| gitleaks | `.github/workflows/security.yml` | existe |
| CodeQL | `.github/workflows/codeql.yml` | existe |
| npm audit | `.github/workflows/security.yml:29,46` (`high+critical`) | existe |
| Dependabot | `.github/dependabot.yml` | existe |

E as actions **já estavam** todas presas a SHA completo de 40 hex: a varredura de
`uses:` em 24 workflows não encontrou nenhuma referência a tag móvel.

### O que faltava de verdade

A **guarda**. Nada impedia que o próximo `uses: fulano/action@v1` entrasse no repositório, e
13 checkouts em jobs com segredos deixavam o token do job gravado em `.git/config` no runner.

### O que foi implementado

| Peça | Arquivo |
| --- | --- |
| Guarda | `scripts/check-workflow-supply-chain.mjs` — `auditarWorkflow` exportada |
| Teste | `tests/scripts/check-workflow-supply-chain.test.ts` — 11 casos |
| Gate no CI | step "Guarda de cadeia de suprimentos dos workflows (QA-35)" em `ci.yml` |
| Catálogo | `scripts/rules/rules/checkers.mjs` → `workflow-supply-chain` (severidade alta) |
| Correção real | `persist-credentials: false` em **13 checkouts** de 10 workflows |

### As cinco regras

| Regra | Barra |
| --- | --- |
| `action-sem-sha` | `uses:` de terceiro sem SHA completo (chamada local e `docker://` são isentas) |
| `permissions-ausente` | workflow sem bloco `permissions:` — herda o default do repositório |
| `permissao-escrita-ampla` | `permissions: write-all` |
| `pull-request-target` | `on: pull_request_target` — roda código do PR com segredos do repo |
| `checkout-de-pr-com-segredo` | job que usa `secrets.*` e faz checkout sem `persist-credentials: false` |

### Por que a regra 5 é por job e não por arquivo

A primeira versão marcava o arquivo inteiro e acusou **17** ocorrências. `e2e.yml` tem 4
checkouts e só 1 job com segredo — os outros 3 eram falso positivo. Gate que grita sem razão
é gate que se aprende a ignorar. Reescopo por job: **13** ocorrências, todas reais, todas
corrigidas.

O resultado fica visível: `node scripts/check-workflow-supply-chain.mjs` →
`✅ 24 workflow(s) auditado(s), nenhum achado`.

### Verificação executada

- `node scripts/check-workflow-supply-chain.mjs` → exit 0, 24 workflows, nenhum achado
- `actionlint .github/workflows/*.yml` (todos os 24) → **OK**
- `npx vitest run tests/scripts/` → **658/658** em 57 arquivos
- `npx tsc --noEmit -p tsconfig.app.json` → exit 0
- `npx eslint tests/scripts/check-workflow-supply-chain.test.ts` → exit 0
- `git diff --stat` dos workflows: **19 inserções, 0 remoções** — só o `with:`/`persist-credentials`

### Erros corrigidos durante o trabalho

Ao inserir `persist-credentials: false` por script, a primeira tentativa recuou o `with:` para
a indentação do `- ` e **quebrou 6 workflows** (YAML inválido). Restaurado com
`git checkout -- .github/workflows/` e refeito calculando a indentação a partir do próprio step;
`actionlint` em todos os arquivos passou a validar cada tentativa antes de seguir. Os 4 casos
com `- uses:` inline e os 9 com `uses:` como campo exigiram duas passadas distintas.

### O que NÃO foi verificado

Os workflows corrigidos nunca rodaram com a mudança no GitHub Actions — a primeira execução
real é a próxima run de cada um. `persist-credentials: false` só é necessário quando um passo
posterior precisa empurrar commit com o token; nenhum dos 13 jobs corrigidos dá `git push`
(conferido), então não há risco de quebra.
