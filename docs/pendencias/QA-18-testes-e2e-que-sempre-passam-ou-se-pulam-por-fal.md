# QA-18 — Testes E2E que sempre passam ou se pulam por falta de dados

- Origem: B. E2E (Playwright) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: um ambiente vazio aprova a suíte sem testar nada.

## Estado real conferido

**RESOLVIDO — não há mais `expect(true)` nem `.catch` mascarando falha, e o spec de PWA saiu do runner principal.**

| Item da ficha | Estado real |
| --- | --- |
| remover `expect(true)` | `grep -rn "expect(true)\|.catch(() => {})" tests/e2e/` → **0 ocorrências** |
| separar o spec de PWA | `playwright.pwa.config.ts` existe ao lado de `playwright.config.ts` |
| fixtures determinísticas | `tests/fixtures/` + `e2e/flows/p0` com número congelado no gate de skip |

**O caso "pula por falta de dados" agora é dívida visível, não verde falso:** `scripts/check-critical-test-skip-budget.mjs:44-56` congela a contagem por arquivo de `e2e/flows/p0` e documenta que os cenários sem corpo viraram `test.fixme`. A catraca **só aperta** — comentário literal no arquivo (`:52`): *"ao destravar um cenário, baixe o número aqui"*.

## O que falta (auditoria)

Nada nos itens pedidos. Seguem como dívida **visível e contabilizada** (não silenciosa) os cenários P0 que dependem de credencial E2E: `06-auth-lifecycle` (4) e outros listados no baseline.

## Camadas afetadas

- tests/e2e/, playwright.pwa.config.ts, scripts/check-critical-test-skip-budget.mjs:31-60

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
