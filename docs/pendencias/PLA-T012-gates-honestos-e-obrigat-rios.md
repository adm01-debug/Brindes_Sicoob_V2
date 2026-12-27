# PLA-T012 — Gates honestos e obrigatórios

- Origem: Fase 2 — CI/CD (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: um "verde" na CI ainda pode esconder auditoria que não rodou.

## Estado real conferido

IMPLEMENTADO nas duas metades

### Checks agregadores sao obrigatorios

A protection de `main` exige 14 contextos (medido via API em 24/12/2026):

```
Gitleaks — Secret Scan                    Analyze (javascript-typescript)
npm audit — CVE Scan                      Segurança, contratos e build
bundle-stats                              lighthouse
Verba e aprovação transacionais           Entrada e demonstrações responsivas
Validar origem confiável                  sicoob-gate
Gate de ref warnings do React             Contratos das Edge Functions (Deno)
Contratos da automação local              e2e
```

Os quatro agregadores — `sicoob-gate`, `Segurança, contratos e build`, `Verba e aprovação
transacionais` e `Contratos das Edge Functions (Deno)` — estao na lista, entao um job que falha
dentro deles derruba o merge. Nenhum deles foi mergeado "verde" por ausencia de check.

### Scripts de auditoria falham quando ha erro

| Script | Comportamento |
| --- | --- |
| `scripts/db/run-sicoob-scenarios.mjs:118` | `process.exit(falhas === 0 ? 0 : 1)` |
| `scripts/db/check-dr-claims.mjs:68` | `process.exit(hasContradiction(verdicts) ? 1 : 0)` |
| `scripts/db/check-dr-claims.mjs:71` | erro de execucao sai com **2** (distinto de contradicao) |
| `scripts/maintenance/run.mjs:709` | propaga `result.exitCode` |

Os `.catch(() => {})` que aparecem nesses arquivos sao limpeza de recurso (`DROP DATABASE IF
EXISTS`, `client.end()`), nao absorcao de resultado. Conferido um por um.

## O que falta (auditoria)

Nada. O que resta e manutencao: todo workflow novo que produza check agregador precisa ser
acrescentado a lista de obrigatorios, senao volta a brecha que esta ficha fechou.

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

- IMPLEMENTADO — 14 checks obrigatorios em `main`, scripts de auditoria com codigo de saida
  honesto.

## Remedição 2026-12-17 (verificação própria)

Gates existem; falta a imunidade a 403 do registry.

- `.github/workflows/lighthouse.yml` e `.github/workflows/bundle-check.yml` existem e usam `cache: 'npm'` (`:45`);
- ambos rodam `npm ci --no-audit --no-fund` (`:48`) **sem retry** — um 403 transitorio do registry ainda derruba o job. Nao implementado aqui porque `\.github/workflows/**` e area de CI (regra 8).

Medicao contra `origin/main` (88742ea9c) nesta data.
