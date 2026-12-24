# PLC-31 — Runbooks operacionais previstos não escritos

- Origem: C. Banco de dados e paridade GitHub × Supabase (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o conhecimento operacional fica na cabeça de quem fez.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

os 5 runbooks e um ensaio feito por terceiro.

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

---

## Reauditoria 2026-12-24

A ficha pedia os 5 runbooks e um ensaio feito por alguem que nao os escreveu. O `ls docs/RUNBOOKS/`
na epoca mostrava dois; hoje mostra onze. Conferido um a um:

| Runbook pedido | Estado |
|---|---|
| `MIGRATIONS.md` | existe |
| `EDGE_FUNCTION_DEPLOY.md` | existe |
| `RLS_INCIDENT.md` | existe |
| `RESTORE_PITR.md` | **faltava** — escrito nesta rodada |
| `PARTITION_MAINTENANCE.md` | **faltava** — escrito nesta rodada |

Alem dos cinco pedidos, ja existiam `CI_VERMELHA.md`, `CREDENTIAL_ROTATION.md`,
`DATABASE_RESTORE.md`, `MCP_DDL_APPLICATION.md`, `ENTREGA.md` e `CRON_FALHANDO.md` (este escrito nesta
serie). `docs/RUNBOOK.md` ganhou o indice de `docs/RUNBOOKS/`, porque ate agora nao havia um lugar que
listasse os onze.

### Por que os dois que faltavam importavam mais do que o numero

`RESTORE_PITR.md` e o unico caminho de recuperacao para **estrago logico** (UPDATE sem WHERE, migration
que moveu dado). O restore de dump, que esta provado, nao desfaz erro ocorrido depois do dump — entao
havia um tipo de incidente coberto por runbook nenhum. O texto deixa o PITR marcado como **nao
verificado** (`docs/DR.md` §2) e manda confirmar antes de prometer janela em documento de negocio.

`PARTITION_MAINTENANCE.md` cobre uma armadilha que ja aconteceu de verdade: a primeira versao de
`ensure_admin_audit_log_partitions()` criava a particao e **nao** ligava RLS nem policies, gerando
particoes abertas para `anon` a cada mes (corrigido em `20260916170000_fix_ensure_admin_audit_log_partitions_rls.sql`,
que consertou 9 particoes retroativamente). O runbook registra a regra — RLS e policy sao parte do DDL
da particao — e o sintoma exato de um mes sem particao: `no partition of relation ... found for row`,
que faz a auditoria parar de registrar **sem** quebrar a acao do usuario.

### O que continua aberto

O **ensaio por terceiro**. Ninguem executou estes dois runbooks. Enquanto isso, eles sao texto conferido
contra o codigo (`cron.job` agendado em `20260916120000_admin_audit_log_operations.sql:72`, particao por
`RANGE (created_at)` em `20260513180124`, PITR com `archive_mode=on` em `docs/DR.md` §2), nao
comportamento provado. O `RESTORE_PITR.md` diz isso na ultima secao: a primeira execucao real precisa
ser treino.
