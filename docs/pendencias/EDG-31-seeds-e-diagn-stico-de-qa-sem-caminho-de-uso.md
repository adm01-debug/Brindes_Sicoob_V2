# EDG-31 — Seeds e diagnóstico de QA sem caminho de uso

- Origem: Sicoob (Edge Functions e integrações)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum para cliente; ocupa vagas e superfície de ataque de funções privilegiadas.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

decidir se as personas de QA são recriadas por script (configurar o segredo) e despublicar o que não for usado.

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

- **PRONTO (23/12/2026).** As duas edges de diagnostico **nao estao publicadas** e isso esta declarado na
  fonte, nao apenas prometido.

`supabase/functions/_shared/edge-authz-manifest.ts`:

| Edge | Declaracao |
|---|---|
| `sicoob-seed-debug` | `:259` — "Diagnostico sanitizado preservado como fonte local; **nao publicado no runtime canonico**", `runtime: "source-only"` |
| `e2e-auth-test` | `:254` — mesmo tratamento, `runtime: "source-only"` |
| `e2e-cleanup` | `:248` — **e** usada de verdade: `scripts/e2e-cleanup.mjs` roda no workflow `e2e.yml`, com segredo dedicado, allowlist e rate limit |

Ou seja: o codigo destas duas fica versionado como fonte para quando for preciso diagnosticar, mas nenhuma
delas ocupa vaga no runtime. E o `e2e-cleanup`, que a auditoria poderia querer despublicar por engano, e
consumida pela suite E2E — despublicar quebraria a limpeza dos testes.

O gate `check-edge-allowlist` classifica isso sozinho (`scripts/ci/check-edge-allowlist-coverage.mjs:88-98`):
funcao chamada so pelo E2E entra em `apenasE2E`, "para ficar visivel sem virar cobranca". Rodado nesta sessao:
PASS.
