# QA-09 — 25 de 26 testes Deno das Edge Functions nunca executam

- Origem: A. Testes unitários (Vitest / Deno) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO desde #771 (07/12/2026, commit `d5c5e9b5e`). `.github/workflows/sicoob-ci.yml:147` roda
`deno test --allow-all --no-check` em `supabase/functions` (job "Contratos das Edge Functions (Deno)"),
que descobre e executa os 54 arquivos `*.test.ts` atuais. O commit original corrigiu os 7 que abortavam
a carga do módulo por falta de variável de ambiente, separando-os via `ignore: SEM_AMBIENTE`.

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
- FECHADO em 09/12/2026: correção já em `main` desde #771 (07/12/2026).
