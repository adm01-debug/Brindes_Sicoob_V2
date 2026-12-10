# PLC-12 — PRs absorvidos pelo #98 continuam abertos

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: há risco de alguém mesclar uma versão antiga por engano.

## Estado real conferido

PR #94 e PR #97 estão com `state: closed` (não mergeados) desde 2026-10-31 e 2026-10-16 respectivamente, e as branches `fix/hermes-h206502-e2e-codeql` e `fix/hermes-h301937-e2e-hosted` já não existem no remoto (confirmado via github_get_branch, 404 em ambas). O risco de merge acidental de versão antiga não existe mais.

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): github_get_pull_request confirma PR #94 (fix/hermes-h206502-e2e-codeql) com state=closed, closed_at=2026-10-31T15:54:24Z, e PR #97 (fix/hermes-h301937-e2e-hosted) com state=closed, closed_at=2026-10-16T12:38:39Z — ambos nunca foram mergeados (merged=false), ou seja, foram fechados como substituídos. github_get_branch retorna 404 'Branch not found' para as duas branches, confirmando que já foram apagadas.
