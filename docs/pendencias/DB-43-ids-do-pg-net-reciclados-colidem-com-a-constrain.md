# DB-43 — IDs do `pg_net` reciclados colidem com a constraint global da outbox

- Origem: Cron/jobs (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: execuções do worker de aprovações falham e a correlação histórica de respostas fica ambígua.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

merge da PR, aplicação da migration allowlisted no banco canônico e validação pós-aplicação do monitor.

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


- **RESOLVIDO em producao (medido em 01/12/2026 por `pg_constraint`).** A tabela
  `public.sicoob_approval_worker_dispatches` tem exatamente duas constraints:
  `sicoob_approval_worker_dispatches_pkey` (PRIMARY KEY (id)) e
  `sicoob_approval_worker_dispatches_state_check`
  (CHECK state IN ('queued','succeeded','failed','timed_out')). A UNIQUE global por
  `request_id` — causa da colisao com os ids reciclados do `pg_net` — **nao existe mais**. E o
  mesmo estado que a guarda `APPROVAL_WORKER_STRUCTURE_SAFE_SQL` de
  `scripts/db/apply-sicoob-migrations.mjs` exige.
- Monitor validado pelo comportamento: `cron.job_run_details` das ultimas 48 h traz
  `sicoob-approval-outbox-worker` com 2880 execucoes e `sicoob-approval-outbox-monitor` com 1440,
  **todas com status `succeeded`** e nenhuma falha. Nao ha execucao do worker falhando por
  constraint.
