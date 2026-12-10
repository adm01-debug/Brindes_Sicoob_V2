# FE-014 — "SSOT" de rotas divergente: matriz RBAC e `docs/ROUTES.md`

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: a auditoria de acesso (`/admin/rbac-rotas`) mostra uma realidade diferente da aplicação.

## Estado real conferido

`docs/ROUTES.md` já é gerado a partir de `src/routes/config/*.ts` por `scripts/generate-routes-map.mjs`, com modo `--check` plugado no CI via `npm run check:routes-map` (package.json:78, usado em `.github/workflows/ci.yml`). O guard de `/tendencias` já foi decidido: `src/lib/rbac/route-matrix.ts:75` define `AdminRoute`/`role: admin`/`mfaAal2: true`, coberto por `tests/sicoob/rbac-routes-integrity.test.ts`.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): `docs/ROUTES.md` já é gerado a partir de `src/routes/config/*.ts` por `scripts/generate-routes-map.mjs`, com modo `--check` plugado no CI via `npm run check:routes-map` (package.json:78, usado em `.github/workflows/ci.yml`). O guard de `/tendencias` já foi decidido: `src/lib/rbac/route-matrix.ts:75` define `AdminRoute`/`role: admin`/`mfaAal2: true`, coberto por `tests/sicoob/rbac-routes-integrity.test.ts`.
