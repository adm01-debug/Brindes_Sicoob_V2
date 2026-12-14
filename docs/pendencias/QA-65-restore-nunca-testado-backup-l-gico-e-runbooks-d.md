# QA-65 — Restore nunca testado; backup lógico e runbooks de recuperação não criados

- Origem: O. Backup e DR (Testes, CI e infraestrutura)
- Status auditoria: NAO_INICIADA | Prioridade: P1 | Esforco: M
- Impacto no negocio: o RTO de 2 h e o RPO de 24 h prometidos não têm nenhuma prova, e em caso de desastre ninguém sabe se a recuperação funciona.

## Estado real conferido

PARCIAL — restore testado e runbook escrito em 2026-12-13; falta apenas o agendamento periódico.

- Restore executado contra produção: 305/305 tabelas (`public` + `auth` + `storage`),
  371.501/371.501 linhas, 24 s, `exit 0`.
- Runbook: `docs/RUNBOOKS/DATABASE_RESTORE.md` (comando único, o que o script faz, fatos medidos,
  recuperação de incidente e limite conhecido do PITR).
- Automação: `scripts/db/test-restore.mjs` (dump com hash, restore em Postgres descartável de mesma major,
  comparação de contagens, tabelas voláteis ignoradas).
- **Dump não é versionado**: 23 MB de dado de produção com PII não entra no git. É gerado sob demanda
  e apagado ao fim; `--keep-dump` preserva para inspeção manual.

## O que falta (auditoria)

- Calendário semestral de ensaio. Precisa de workflow agendado + secret da string de conexão —
  é `.github/workflows`, portanto não foi criado sem autorização do dono.

## Camadas afetadas

- `scripts/db/test-restore.mjs`, `docs/RUNBOOKS/DATABASE_RESTORE.md`, `docs/DR.md`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Continuidade do negócio: pedidos, verbas e aprovações ficam recuperáveis e há prova do tempo real.

## Dependencias

- Secret da string de conexão, para o ensaio agendado.

## Criterio de aceite

- [x] dump com hash
- [x] restore em ambiente descartável com contagens conferidas
- [x] runbook de recuperação
- [ ] calendário semestral (workflow agendado)

## Estado final

- PARCIAL: capacidade e procedimento comprovados; falta o ensaio periódico automatizado.