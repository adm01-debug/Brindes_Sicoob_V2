# QA-06 — Gate de "skips críticos" com escopo cego

- Origem: A. Testes unitários (Vitest / Deno) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: novos testes desligados entram sem que o gate perceba.

## Estado real conferido

scripts/check-critical-test-skip-budget.mjs:29 confirma roots = tests/p0, tests/rls, tests/security, e2e/flows/p0; reconhece arquivos .test. e .spec.; BASELINE_BY_FILE (linhas 32-55) mantém orçamento por arquivo, não agregado. Estado já estava correto e batia com o que o próprio doc registrou em 18/11/2026.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): O próprio doc já registra o estado corrigido ('feito em 18/11/2026'). Conferido no código atual: scripts/check-critical-test-skip-budget.mjs linha 29 define roots = ['tests/p0', 'tests/rls', 'tests/security', 'e2e/flows/p0'], reconhece .test. e .spec. (comentário linha 9), e mantém BASELINE_BY_FILE por arquivo (linhas 32-55), exatamente como descrito.
