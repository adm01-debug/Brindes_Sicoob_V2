# ADM-04 — QA: Evidências de release, Auditoria RLS e detalhe de execução sem rota

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: as evidências de liberação e a auditoria de RLS, exigidas no go-live, não são consultáveis pela tela.

## Estado real conferido

**RESOLVIDO.** As três rotas pedidas existem e o detalhe está linkado a partir do Pré-flight:

| Rota | Onde | Quem abre |
| --- | --- | --- |
| `/admin/qa/run/:id` | `src/routes/config/admin.ts:142` | `PreflightPage.tsx` via `navigate(`/admin/qa/run/${run.id}`)` |
| `/admin/qa/release-evidences` | `src/routes/config/dev.ts:64` | menu de QA, sob `DevRoute` |
| `/admin/seguranca/rls` | `src/routes/config/dev.ts:68` | matriz RBAC e menu de segurança |

`FixedUsersSeedCard` está montado em `PreflightPage.tsx`. O `NAO IMPLEMENTADO` que sobrava era resíduo de
geração, não estado do código: a reme­dição de 2026-12-17 no fim desta ficha já registrava a entrega.

## O que falta (auditoria)

Nada. Nada pendente. As três rotas existem e o detalhe é alcançável pela tela, não só por URL.

## Camadas afetadas

- src/routes/config/admin.ts:142 (`/admin/qa/run/:id`), src/routes/config/dev.ts:64 (`/admin/qa/release-evidences`) e :68 (`/admin/seguranca/rls`)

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

## Remedição 2026-12-17 (verificação própria)

As três rotas pedidas existem e o detalhe está linkado:

- detalhe de execução — `/admin/qa/run/:id` (`src/routes/config/admin.ts:130-131`), aberto por
  `PreflightPage.tsx:174` (`navigate(`/admin/qa/run/${run.id}`)`);
- evidências de release — `/admin/qa/release-evidences` (`src/routes/config/dev.ts:64-65`);
- auditoria RLS — `RLSAuditPage` roteada em `src/routes/config/dev.ts:69` e `/admin/seguranca/rls` na matriz
  de rotas.

Além disso `FixedUsersSeedCard` está montado em `PreflightPage.tsx:259`. Nada pendente.
