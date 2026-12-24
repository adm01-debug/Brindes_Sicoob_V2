# QA-58 — Ruleset com bypass do Lovable e configurações do repositório pendentes

- Origem: M. Branch protection e governança (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o Lovable e outros agentes podem empurrar direto para produção, e branches abandonadas acumulam.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

aplicar o ruleset (decisão sobre o bypass do `lovable-dev[bot]`), permitir só squash, apagar a branch após o merge e exigir branch atualizada.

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

Medido na API do repositorio, nao lido em documentacao:

| O que a ficha pediu | Estado medido |
|---|---|
| so squash | `allow_squash_merge=true`, `allow_merge_commit=false`, `allow_rebase_merge=false` |
| apagar branch apos merge | `delete_branch_on_merge=true` |
| exigir branch atualizada | `required_status_checks.strict=true` (14 checks) |
| aplicar aos admins | `enforce_admins=true` |
| ruleset com bypass do `lovable-dev[bot]` | **decidido nao criar** — `GET /rulesets` devolve `[]` |

### A decisao sobre o bypass

O bypass nunca foi necessario. O branch protection classico ja bloqueia push direto de qualquer
autor, humano ou robo (`enforce_admins=true`, `allow_force_pushes=false`), e o Lovable entrega por
pull request. Criar um ruleset so para dar ao bot uma porta que ninguem mais tem, num repositorio
com zero revisores humanos, seria reabrir a excecao que a auditoria pediu para fechar. Registrado
em `docs/BRANCH_PROTECTION.md` § "Por que nao criar o ruleset", com o caso em que a decisao mudaria
(o Lovable precisar de status `pending`), e a solucao para esse caso e ajustar o job, nao abrir a
branch.

### O que ainda estava furado e foi corrigido

A ficha mirava a configuracao do repositorio, mas o furo real estava no **sentinela**:
`.github/workflows/branch-protection-sentinel.yml` aceitava `lovable-dev[bot]`,
`gpt-engineer-app[bot]` e `renovate[bot]` como autores legitimos de push em `main` e marcava "OK:
bot oficial". O sentinela audita depois do fato, entao aquele OK esconderia exatamente o push que
ele existe para denunciar. Removidos da lista (`:49` e o comentario `:35`); so `github-actions[bot]`
e `dependabot[bot]` passam. `actionlint` exit 0.

Tambem corrigido: `docs/agentes/github-ci.md` ganhou a linha "Quem pode empurrar em `main`" e
`docs/BRANCH_PROTECTION.md` recebeu o estado medido em 24/12 e teve a secao "Configuracao alvo"
marcada como superada por esse estado.

### O que NAO foi verificado

Nenhum push dos bots removidos aconteceu depois da mudanca para provar a recusa. A regra e estatica
e `actionlint` a valida sintaticamente; o comportamento so se confirma no proximo push real.
