# QA-03 — Testes de RLS "estáticos" que dizem detectar drift do banco, mas comparam a fixture com ela mesma

- Origem: A. Testes unitários (Vitest / Deno) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: uma alteração de política de acesso em produção que exponha orçamentos entre vendedores não é detectada.

## Estado real conferido

**RESOLVIDO — o teste lê o banco de verdade e o gate cobra o skip.** `tests/rls/critical-tables-rls.test.ts:9` declara a mudança: *"Agora: le pg_class/pg_policies de verdade e valida os invariantes sobre o resultado"*. A consulta real está em `:88` (`LEFT JOIN pg_policies p`).

Sem credencial ele **não finge passar**: `:63` monta `motivoSkip = 'Sem SUPABASE_ACCESS_TOKEN nem SUPABASE_DB_URL: nao ha como ler pg_policies.'` e `:107,116,124,133,147,159,180,198` fazem `ctx.skip()` **com motivo**. Com credencial, os 8 casos executam.

**A catraca:** `scripts/check-critical-test-skip-budget.mjs:38-41` registra `critical-tables-rls.test.ts: 8` no baseline e explica que o arquivo *"antes era espelho em memória com `expect(true).toBe(true)`"*. O gate contabiliza cada skip, então um skip novo reprova.

Outros testes RLS que consultam `pg_policies` de verdade: `tests/p0/rls-data-integrity.test.ts`, `tests/security/rls-seller-policies.spec.ts`, `tests/rls/telemetry-logs-connections-access.test.ts`, e os cenários `pa-budget-autoridade`, `audit-log-particoes-initplan`, `push-subscriptions-initplan`.

## O que falta (auditoria)

Nada no teste. O que continua sem execução local é o **estado real de produção**: exige `SUPABASE_ACCESS_TOKEN`/`SUPABASE_DB_URL`, e sem eles o resultado é skip honesto, não verde.

## Camadas afetadas

- tests/rls/critical-tables-rls.test.ts:9,63,88,107-198, scripts/check-critical-test-skip-budget.mjs:38-41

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
