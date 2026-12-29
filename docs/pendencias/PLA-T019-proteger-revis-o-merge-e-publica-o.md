# PLA-T019 — Proteger revisão, merge e publicação

- Origem: Fase 2 — CI/CD (Plano de encerramento (100 etapas))
- Status auditoria: NAO_INICIADA | Prioridade: P1 | Esforco: P
- Impacto no negocio: qualquer pessoa com acesso pode colocar código quebrado ou inseguro no ar sem passar pelos testes.

## Estado real conferido

IMPLEMENTADO em 22/12/2026. Auditado na API do GitHub (`branches/main/protection`) e corrigido onde faltava:

| Item | Antes | Agora |
|---|---|---|
| Contexts obrigatórios | 13 | **14** — entrou `e2e` |
| `enforce_admins` | true | true (mantido) |
| Conversas resolvidas | true | true |
| Histórico linear | true | true |
| Force-push / apagar `main` | false / false | false / false |
| Revisão obrigatória | 0 (aprovação de colega não existe no repo de um dono só) | 0 |
| Último push aprovado | false | false — decisão: o repo libera PR por bot (`Copilot`, `github-actions`), e exigir isso travaria o fluxo |
| Só squash + apagar branch | squash=true, merge/rebase=false, `delete_branch_on_merge=true` | mantido |

O job `e2e` de `.github/workflows/e2e.yml` já existia com o comentário *"O check obrigatório `e2e` em PR
executa somente specs públicos sem secrets"*, mas nunca foi exigido na `main`: PR com e2e vermelho entrava.

## O que falta (auditoria)

checks obrigatórios (Segurança/contratos/build, e2e, Gitleaks, bundle, `sicoob-gate`), `enforce_admins`, último push aprovado, só squash e exclusão automática de branch.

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

- IMPLEMENTADO (proteção verificada e corrigida na API em 22/12/2026)
