# PLC-09 — Endurecimento da cadeia de suprimentos dos workflows

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: um workflow mal configurado ou uma action comprometida pode vazar segredos de produção.

## Estado real conferido

IMPLEMENTADO. A ficha é duplicata de **QA-35** (mesmo escopo, mesma origem), que já tinha entregue o
gate. A reauditoria achou **um** item genuinamente em falta — OpenSSF Scorecard — e ele foi
implementado agora.

O que **já existia** antes desta rodada, conferido arquivo a arquivo:

| Item do plano | Onde | Estado |
| --- | --- | --- |
| Action presa a tag móvel | `check-workflow-supply-chain.mjs` regra `action-sem-sha` | OK |
| Workflow sem `permissions` | regra `permissions-ausente` | OK |
| `write-all` | regra `permissao-escrita-ampla` | OK |
| `pull_request_target` | regra `pull-request-target` | OK |
| Checkout com token e segredo no disco | regra `checkout-de-pr-com-segredo` | OK |
| Retenção de artefato reduzida | 1 dia em `contexto.yml`; 7 em `sicoob-ci`, `e2e`, `edge-published-drift`; 14 em `ci`, `lighthouse` | OK |
| CodeQL | `.github/workflows/codeql.yml` | OK |
| Dependency Review | `.github/workflows/dependency-review.yml` | OK |
| **OpenSSF Scorecard** | **faltava** | **feito agora** |

## O que falta (auditoria)

Nada.

## Camadas afetadas

- `.github/workflows/scorecard.yml` — NOVO (PLC-09)
- `scripts/check-workflow-supply-chain.mjs` — gate que valida o novo workflow (QA-35)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Scorecard roda semanal (segunda 05:25 UTC), em push na `main` e em mudança de regra de proteção de branch
- Publica SARIF em **Security > Code scanning**, aba "Scorecard" — não barra PR

## Dependencias

- Nenhuma dependência de pacote. Três actions fixadas por SHA e conferidas contra a API do GitHub:
  - `ossf/scorecard-action` → `23f22cd43608bae7a1f1fa2603d7314dee9538a5` (v2.6.0)
  - `actions/upload-artifact` → `cf430e030ddbb5b0abf93d22962f4752f3646cd9` (v7.0.2 — tag de commit, resolvida na API)
  - `github/codeql-action/upload-sarif` → `536ab0cf61cdc964bbc218ac93b5274e7c297b2c` (v4 — mesmo SHA que o `codeql.yml` já usa)

## Criterio de aceite

- [x] As 5 regras do gate de cadeia de suprimentos rodando no `ci.yml`
- [x] Retenção de artefatos reduzida
- [x] CodeQL e Dependency Review ativos
- [x] OpenSSF Scorecard ativo, com `publish_results: true` e SARIF no Code scanning
- [x] `actionlint .github/workflows/scorecard.yml` limpo
- [x] `node scripts/check-workflow-supply-chain.mjs` → 25 workflows, nenhum achado

## Estado final

- PRONTO

## Notas de implementacao

`permissions` do workflow é `read-all` no topo, e o job de análise eleva só o que precisa
(`security-events: write` para o SARIF, `id-token: write` para o OIDC do `publish_results`).
Isso satisfaz a regra `permissao-escrita-ampla` do próprio gate: o escopo amplo está no job, não
no arquivo.

