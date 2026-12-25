# QA-49 — Gates de qualidade prontos que nunca rodam contra o código real

- Origem: I. Scripts npm (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: regressões de roteamento e de frescor de preço passam sem bloqueio.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

adicionar ao `ci.yml` (são baratos) e ligar o `healthcheck` ao pós-deploy (QA-40).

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

- **PRONTO (23/12/2026).** Levantados todos os scripts de `package.json` que nao aparecem em nenhum
  workflow: eram 8 gates reais parados. Rodados um a um contra a arvore desta data.

| Gate | Antes | Medicao | Agora |
|---|---|---|---|
| `check:edge-request-id` | nunca rodava | exit 0 | no CI |
| `check:route-error-element` | nunca rodava | exit 0 | no CI |
| `check:aschild-nesting` | nunca rodava | exit 0 | no CI |
| `check:route-ref-usage` | nunca rodava | exit 0 | no CI |
| `check:docs-consistency` | nunca rodava | exit 0 | no CI |
| `check:client-logging` | nunca rodava | **exit 1** — `src/pages/QAPage.tsx` sem log estruturado | corrigido + no CI |
| `check:migrations-manifest` | nunca rodava | exit 1: exige `SUPABASE_ACCESS_TOKEN`/`SUPABASE_DB_URL` | fora — e gate de banco, nao de codigo |
| `release:manifesto:conferir` | nunca rodava | exit 1: SHA do manifesto difere do checkout por desenho | fora — so faz sentido no release, nao em PR |

Correcao de codigo incluida: `src/pages/QAPage.tsx` ganhou `createClientLogger('qa.console')` +
`log.debug('qa.console.view')`, seguindo o padrao de `QuotesDashboardPage.tsx:371-372`. Com isso o gate
reporta **32 telas de rota critica emitem log estruturado**.

Verificacao executada:
- `actionlint .github/workflows/ci.yml` -> **OK**.
- YAML do `ci.yml` parseia.
- Os 6 gates -> **PASSA** individualmente com o workflow novo.
- `npx tsc --noEmit -p tsconfig.json` -> **0 erros**.

Os dois gates de manifesto ficam fora de proposito e o motivo esta registrado no proprio `ci.yml`: um
precisa de credencial de banco (roda pelo job de migration) e o outro compara com o commit de release, o
que reprovaria toda PR.
