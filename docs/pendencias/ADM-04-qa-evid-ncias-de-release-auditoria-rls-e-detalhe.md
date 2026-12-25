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

- PRONTO (23/12/2026). A ficha estava desatualizada: as tres rotas existem e estao ligadas.

| Peca | Evidencia |
|---|---|
| Rota de detalhe | `src/routes/config/admin.ts:170-171` — `/admin/qa/run/:id` -> `QARunDetailPage` |
| Link a partir do Pre-flight | `src/pages/admin/qa/PreflightPage.tsx:174` — `navigate(\`/admin/qa/run/${run.id}\`)` |
| Evidencias de release | `src/routes/config/dev.ts:64-65` — `/admin/qa/release-evidences` |
| Pre-flight | `src/routes/config/dev.ts:56-57` — `/admin/qa/preflight` |
| Auditoria RLS | `src/routes/config/dev.ts:68-69` — `/admin/seguranca/rls` |

`QARunDetailPage.tsx` le `qa_runs` e `qa_run_steps` direto do Supabase, entao o detalhe mostra os passos
da execucao de verdade, nao um mock. O `MainLayout` esta importado no arquivo mas comentado porque o
layout vem do `defineRoute` — nao e codigo morto acidental.
