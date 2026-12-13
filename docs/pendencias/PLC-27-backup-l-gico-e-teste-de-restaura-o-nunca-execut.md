# PLC-27 — Backup lógico e teste de restauração nunca executados

- Origem: C. Banco de dados e paridade GitHub × Supabase (Planos de melhorias e correções)
- Status auditoria: NAO_INICIADA | Prioridade: P1 | Esforco: M
- Impacto no negocio: se o banco for corrompido, não há prova de que dá para recuperar pedidos, verbas e aprovações.

## Estado real conferido

PARCIAL — dump e restore executados contra produção em 2026-12-13; confirmação de PITR bloqueada por credencial.

Medido: `pg_dump -Fc` de 23,1 MB (sha256 `c9720dd379713b3817f931b5287cad9afb29f4607c837b1a7a6e7d89e02b594b`),
restore em `postgres:17-alpine` descartável em 24 s, **305 tabelas × 305** (`public` + `auth` + `storage`)
e **371.501 linhas × 371.501**. As divergências são só tabelas voláteis com cron ativo
(`health_probe_runs`, `sicoob_approval_worker_dispatches`, `telemetry_events`). 8 erros de restore
ignorados, todos `setval` de sequências do schema `cron`. Servidor de origem: PostgreSQL 17.6.

Reprodutível: `node scripts/db/test-restore.mjs` — validado em banco descartável (3 tabelas, 7.500 linhas)
e em produção, ambos `exit 0`.

## O que falta (auditoria)

- Confirmação de PITR. A Management API responde **403** (`account does not have the necessary privileges`)
  com o token disponível e o endpoint de backups responde **404**. Depende de credencial com privilégio de dono.

## Camadas afetadas

- `scripts/db/test-restore.mjs` (novo)
- `docs/RUNBOOKS/DATABASE_RESTORE.md` (novo)
- `docs/DR.md` §2 e §4 (PITR marcado como não verificado; teste registrado)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- o dump contém dado de produção: nunca é versionado e é apagado ao fim do teste.

## Raio de impacto

- Recuperação de desastre do banco canônico. O script só lê a origem; nenhuma escrita.

## Dependencias

- Credencial da Management API com privilégio de dono do projeto, para PITR.

## Criterio de aceite

- [x] dump com hash
- [x] restore em ambiente descartável com contagens conferidas
- [ ] confirmação de PITR

## Estado final

- PARCIAL: recuperação por dump lógico comprovada; PITR não verificado.