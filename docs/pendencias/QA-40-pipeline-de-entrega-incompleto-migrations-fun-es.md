# QA-40 — Pipeline de entrega incompleto (migrations, funções, produção, gate do Vercel)

- Origem: H. Workflows do GitHub (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P1 | Esforco: G
- Impacto no negocio: o código vai para produção (Vercel/Lovable) mesmo com CI vermelho, e as migrations seguem por caminho manual.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

workflow de migrations com dry-run, publicação de todas as funções com aprovação, smoke pós-deploy e gate do Vercel.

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

A ficha dizia "NAO IMPLEMENTADO" e descrevia quatro itens. Conferido no código, **três já existiam**:
`pipeline-entrega.yml` (porta única com `dry-run` em toda PR, ordem banco→código, sonda pós-deploy e
smoke do artefato), `apply-sicoob-migrations.yml`, `deploy-sicoob-functions.yml` e
`migration-ledger-drift.yml`. O que faltava mesmo era o quarto.

### O que faltava e foi feito: gate do Vercel

`vercel.json` → `git.deploymentEnabled` desligava só as branches de agente listadas. Nada verificava
essa lista. Remover uma linha dela não quebra build nenhum, então nenhum teste reclamava — e a partir
daí todo push daquele agente passaria a abrir prévia, consumindo cota de build e criando um artefato
promovível que **não** é o revisado.

| Entrega | Arquivo |
| --- | --- |
| Checker com 5 regras (`gate-ausente`, `gate-formato`, `prefixo-ausente`, `prefixo-ativo`, `json-invalido`) | `scripts/check-vercel-deployment-gate.mjs` |
| 7 testes, incluindo o `vercel.json` real do repositório | `tests/scripts/check-vercel-deployment-gate.test.ts` |
| Step no CI | `.github/workflows/ci.yml` |
| Catálogo de checkers | `scripts/rules/rules/checkers.mjs` |
| Runbook do caminho de entrega | `docs/RUNBOOKS/ENTREGA.md` |

### Evidência

```
node scripts/check-vercel-deployment-gate.mjs
→ ✅ 5 prefixo(s) de agente desligados no Vercel.
npx vitest run tests/scripts/          → 665/665 em 58 arquivos
actionlint .github/workflows/ci.yml    → OK
npx tsc --noEmit -p tsconfig.app.json  → exit 0
npx eslint <teste novo>                → exit 0
```

Uma execução do suite falhou por timeout de 5 s em `check-edge-allowlist-coverage.test.ts`, teste que
varre o repositório e disputa CPU com os demais em paralelo. Isolado: 14/14 verde. Repetido: verde.
Não é regressão deste trabalho — fica registrado como fragilidade herdada.

### O que NÃO foi verificado

Nenhum destes workflows rodou no GitHub Actions depois da mudança: o CI desta branch ainda não
executou. O resultado do build no Actions é a prova que falta.
