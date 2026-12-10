# DB-32 — Checks de hardening dependem de job inexistente e de MFA "assumido"

- Origem: Segurança/RBAC (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o painel de segurança mostra falha permanente, o que gera alarme diário a admins e acostuma a ignorar alertas, e ao mesmo tempo dá ponto de MFA sem conferir.

## Estado real conferido

A função public.check_hardening_status() foi redefinida (migration 20261207190000_corrigir_checks_hardening_db32.sql) para consultar cron.job.jobname='cleanup-security-logs' (confirmado ativo em produção) e para medir MFA real em auth.mfa_factors, em vez de um ponto fixo assumido. O painel HardeningHealthCard.tsx exibe o resultado real.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Migration supabase/migrations/20261207190000_corrigir_checks_hardening_db32.sql redefine check_hardening_status() para checar o job real 'cleanup-security-logs' (não mais 'cleanup-security-logs-daily') e medir MFA via auth.mfa_factors (fator verificado em admin/dev) em vez de valor fixo. Confirmado em produção via MCP supabase_db_query: cron.job tem jobname='cleanup-security-logs' com active=true, e a função check_hardening_status() existe (comentário explícito 'DB-32' no corpo da migration). src/components/admin/security/HardeningHealthCard.tsx:42 também documenta a correção.
