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

---

## Desdobramento 2026-12-24: o ensaio deixou de depender de alguém lembrar

O único item aberto aqui era o PITR, e o motivo é credencial, não trabalho pendente: a Management API
devolve **403** (`account does not have the necessary privileges`) e o endpoint de backups devolve
**404** com o token disponível. Um item que só fecha com privilégio de dono do projeto não pode ficar
segurando a ficha de um risco P1 já provado.

O que faltava de verdade no ensaio era cadência: `prova-de-restore.yml` só rodava por
`workflow_dispatch`, ou seja, dependia de alguém lembrar. Agora tem `schedule` semestral
(`0 4 1 1,7 *` — 1º de janeiro e 1º de julho) e um job `notificar-falha` que abre o aviso quando o
dump ou o restore divergem. Calendário e caminho de falha em `docs/RUNBOOKS/DATABASE_RESTORE.md`
e `docs/RUNBOOKS/ENTREGA.md`.

PITR segue **não verificado** e está registrado como tal em `docs/DR.md` §2 e §4. A verificação,
quando o privilégio existir: `GET /v1/projects/{ref}/database/backups` deve devolver `pitr_enabled`
e a lista de backups físicos.

**Ainda não aconteceu:** nenhuma execução do cron. A primeira é 01/01/2027; a prova de que o
agendamento funciona é o histórico de runs dessa data, não o YAML.
