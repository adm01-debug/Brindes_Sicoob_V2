# QA-01 — Gate de cobertura de 80% restrito a 9 arquivos

- Origem: A. Testes unitários (Vitest / Deno) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: o "80% de cobertura" divulgado vale para menos de 1% do sistema, e regressões no restante passam sem alarme.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

medir `src/`, com limite mínimo por módulo crítico (orçamento, verba, pedidos, RBAC) e regra de não-regressão.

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

### Estado real conferido em 2026-12-15 (repositorio)

- **RESOLVIDO** — o gate deixou de olhar so 9 arquivos de aprovacao de orcamento.
- `vitest.config.ts:61-124`: `coverage.include` cresceu de 9 para 21 arquivos e entrou a instrumentacao por modulo critico: verba (`budgetService`, `cooperativaBudgetService`, `useSicoobBudget`, `usePaBudget`, `paBudgetState`), pedidos (`orderBudgetProjection`, `orderService`, `useSicoobOrder`) e RBAC (`role-policy`, `route-matrix`, `sicoob-rbac`, `useRBAC`).
- `coverage.thresholds` tem piso por modulo (ex.: `orderBudgetProjection.ts` 95/95/95/95, `role-policy.ts` 95/80/95/95, `orderService.ts` 50/40/60/55), com o comentario explicando por que o glob de 9 arquivos foi mantido igual ao gate anterior em vez de virar 9 entradas de 80%.
- Enforcement real: `.github/workflows/ci.yml:111` roda `npm run test:coverage:ci` e `:117` roda `node scripts/coverage-ratchet.mjs` contra `scripts/coverage-baseline.json` (so pode subir).
- Observacao: o piso por modulo trava o patamar medido, nao impoe 80% de uma vez — subir cada modulo para 80% e trabalho de teste, nao de configuracao.
