# QA-47 — Documentação de CI e runbook "CI vermelha" desatualizados ou inexistentes

- Origem: H. Workflows do GitHub (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: na próxima quebra de CI, ninguém sabe quem age nem como.

## Estado real conferido

Resolvido — ver o fechamento no fim desta ficha e `docs/CI_CD.md`.

## O que falta (auditoria)

atualizar os documentos e criar o runbook (quem reexecuta, quando reverter).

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

- PRONTO

---

## Fechamento (auditoria 2026-12-24)

O runbook não existia: `docs/RUNBOOK.md` tem severidade e fluxo de incidente genérico, mas
nada dizia o que fazer com um check vermelho — quem reexecuta, quando reverter, nem o que cada
rotina agendada vermelha significa.

**Criado:** `docs/RUNBOOKS/CI_VERMELHA.md`, ao lado dos seis runbooks já existentes
(`MIGRATIONS.md`, `RLS_INCIDENT.md`, `DATABASE_RESTORE.md`, `EDGE_FUNCTION_DEPLOY.md`,
`MCP_DDL_APPLICATION.md`, `CREDENTIAL_ROTATION.md`).

Cobre, na ordem em que o problema aparece: como se descobre (check no PR + issue automática da
QA-43), ler `gh run view --log-failed` em vez do log inteiro, distinguir falha herdada de falha
própria, quando reexecutar e quando reverter, o que cada uma das 7 rotinas costuma significar
quando fica vermelha, e `actionlint` obrigatório antes de tocar em workflow.

Não descreve pipeline que não existe: as tabelas foram escritas a partir dos workflows reais
deste repositório.

**Verificação executada:** cada workflow citado foi conferido em `.github/workflows/`
(`ci.yml`, `security-compliance.yml`, `migration-ledger-drift.yml`, `schema-baseline-drift.yml`,
`edge-published-drift.yml`, `db-performance-audit.yml`, `inventario-estado-semanal.yml`), e os
seis runbooks vizinhos existem em `docs/RUNBOOKS/`. Alteração só de documentação: sem teste.
