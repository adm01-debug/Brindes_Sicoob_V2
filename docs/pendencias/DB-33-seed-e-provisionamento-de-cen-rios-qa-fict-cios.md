# DB-33 — Seed e provisionamento de cenários QA fictícios

- Origem: Segurança/RBAC (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a equipe de QA vê "cenário criado com sucesso" quando nada foi criado, e os testes rodam sobre dados inexistentes.

## Estado real conferido

seed_qa_scenario e provision_qa_accounts foram desativadas (RAISE EXCEPTION + REVOKE ALL de PUBLIC/anon/authenticated) na migration 20261207200000_desativar_seed_qa_ficticio_db33.sql; confirmado em produção que 'authenticated' não tem mais EXECUTE. O cliente real (src/lib/qa-seed.ts) já chama a Edge sicoob-seed-qa, que grava qa_runs/qa_run_steps de verdade.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Migration supabase/migrations/20261207200000_desativar_seed_qa_ficticio_db33.sql substitui seed_qa_scenario() e provision_qa_accounts() por RAISE EXCEPTION ('foi desativada (DB-33)') e revoga EXECUTE de PUBLIC/anon/authenticated. src/lib/qa-seed.ts chama a Edge real sicoob-seed-qa (supabase/functions/sicoob-seed-qa/index.ts). Confirmado em produção via MCP: has_function_privilege('authenticated', ..., 'EXECUTE') = false para seed_qa_scenario.
