# QA-07 — Gate "Strict ref-warning" documentado, mas desligado (setups órfãos)

- Origem: A. Testes unitários (Vitest / Deno) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: avisos de React que quebram menus e diálogos passam silenciosamente.

## Estado real conferido

O setup tests/setup-ref-warning-capture.ts esta registrado em vitest.config.ts:28 (setupFiles), com comentario confirmando que antes ficava orfao e o gate documentado em docs/testing/STRICT_REF_WARNING_GATE.md nunca rodava. .github/workflows/ci.yml tem job strict-ref (linhas 220-237) que executa npm run test:strict-ref, citando QA-07 no comentario do proprio workflow. O gate esta implementado e ativo no CI.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): vitest.config.ts:28 registra setupFiles com './tests/setup-ref-warning-capture.ts', com comentario confirmando que antes ficava fora do setupFiles e o gate nunca rodava. .github/workflows/ci.yml:220-237 tem job dedicado 'strict-ref' que cita QA-07 no proprio comentario e roda 'npm run test:strict-ref' (package.json:52: STRICT_REF_WARNINGS=1 vitest run && node scripts/consolidate-console-snapshot.mjs).
