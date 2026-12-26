# QA-21 — Spec Playwright perdido em `tests/e2e/rbac-dev-technical-routes.test.ts`

- Origem: B. E2E (Playwright) (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a separação de acesso entre administrador e desenvolvedor nas telas técnicas não é testada.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

mover para `e2e/` com `loginAs('admin'|'dev')` ou apagar.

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

- **PRONTO (23/12/2026)** — o arquivo nao existe mais; nada a mover.

`ls tests/e2e/rbac-dev-technical-routes.test.ts` -> nao existe. `find . -name "rbac-dev-technical-routes*"`
fora de `node_modules` -> vazio. A spec ja foi removida por outro agente e o RBAC continua coberto pelos
testes de `src/routes/config/sicoob-rbac.ts` e por `tests/` proprios.

Confirma tambem que `tests/e2e/` nao esta sendo lido pelo Playwright (que usa `e2e/`) — a ficha era sobre
spec perdido em pasta errada, e o spec sumiu de la.
