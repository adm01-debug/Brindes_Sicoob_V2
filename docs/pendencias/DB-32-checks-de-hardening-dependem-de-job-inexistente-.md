# DB-32 — Checks de hardening dependem de job inexistente e de MFA "assumido"

- Origem: Segurança/RBAC (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. Migration `20261207190000_corrigir_checks_hardening_db32.sql` passou a consultar o job
real (`cron.job.jobname = 'cleanup-security-logs'`, não o `'cleanup-security-logs-daily'` que nunca
existiu) e a medir MFA de verdade por fatores verificados em `auth.mfa_factors` para admin/dev, em vez do
ponto fixo assumido. `20261207370000_db32_hardening_sem_regredir_notificacao.sql` preserva a correção.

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
- FECHADO em 09/12/2026: correção já está em `main` desde 07/12/2026.
