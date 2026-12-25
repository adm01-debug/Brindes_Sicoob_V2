# QA-12 — Specs `e2e/routes/sicoob/*.spec.ts` não pertencem a nenhum projeto Playwright

- Origem: B. E2E (Playwright) (Testes, CI e infraestrutura)
- Status auditoria: ORFA | Prioridade: P1 | Esforco: M
- Impacto no negocio: o controle de acesso do portal Sicoob (quem vê pagamentos e aprovações) não tem verificação automática.

## Estado real conferido

**RESOLVIDO — medido em 23/12.** `playwright.config.ts:306` e `:317` incluem `sicoob` no `testMatch` de `routes-authed` e `routes-guards`; os 6 specs de `e2e/routes/sicoob/` importam `fixtures/test-base` e nao ha UUID fixo (`grep` por uuid: zero ocorrencias). Conferido em 23/12.

## O que falta (auditoria)

incluir `sicoob` no `testMatch` de `routes-authed`/`routes-guards`, trocar os IDs fixos por fixtures reais e corrigir o RBAC exposto.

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

- RESOLVIDO. `playwright.config.ts:306` e `:317` incluem `sicoob` no `testMatch` de `routes-authed` e `routes-guards`; os 6 specs de `e2e/routes/sicoob/` importam `fixtures/test-base` e nao ha UUID fixo (`grep` por uuid: zero ocorrencias). Conferido em 23/12.
