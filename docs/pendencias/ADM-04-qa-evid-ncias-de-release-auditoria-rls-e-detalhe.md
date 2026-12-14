# ADM-04 — QA: Evidências de release, Auditoria RLS e detalhe de execução sem rota

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: as evidências de liberação e a auditoria de RLS, exigidas no go-live, não são consultáveis pela tela.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

registrar as 3 rotas sob `DevRoute`, por exemplo `/admin/qa/runs/:id`, e linkar o detalhe a partir do Pré-flight.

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

## Remedição 2026-12-17 (verificação própria)

As três rotas pedidas existem e o detalhe está linkado:

- detalhe de execução — `/admin/qa/run/:id` (`src/routes/config/admin.ts:130-131`), aberto por
  `PreflightPage.tsx:174` (`navigate(`/admin/qa/run/${run.id}`)`);
- evidências de release — `/admin/qa/release-evidences` (`src/routes/config/dev.ts:64-65`);
- auditoria RLS — `RLSAuditPage` roteada em `src/routes/config/dev.ts:69` e `/admin/seguranca/rls` na matriz
  de rotas.

Além disso `FixedUsersSeedCard` está montado em `PreflightPage.tsx:259`. Nada pendente.
