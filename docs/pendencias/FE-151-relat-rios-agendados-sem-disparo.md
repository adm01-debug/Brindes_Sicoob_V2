# FE-151 — Relatórios agendados sem disparo

- Origem: 15. Notificações e relatórios (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o usuário agenda um relatório semanal que nunca chega.

## Estado real conferido

O cron que faltava já existe e está aplicado em produção: `supabase/migrations/20261122180000_schedule_scheduled_reports_worker.sql` cria `dispatch_scheduled_reports()` e agenda `cron.schedule('scheduled-reports-worker', '*/10 * * * *', ...)`, confirmado como "aplicada" no ledger (`supabase/migrations_manifest.json`, versão 20261122180000). A credencial do provedor de e-mail já existe e é compartilhada com outros fluxos (`RESEND_API_KEY`, `docs/agentes/servicos.md:85`), lida em `supabase/functions/send-scheduled-reports/index.ts:44`.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): O cron que faltava já existe e está aplicado em produção: `supabase/migrations/20261122180000_schedule_scheduled_reports_worker.sql` cria `dispatch_scheduled_reports()` e agenda `cron.schedule('scheduled-reports-worker', '*/10 * * * *', ...)`, confirmado como "aplicada" no ledger (`supabase/migrations_manifest.json`, versão 20261122180000). A credencial do provedor de e-mail já existe e é compartilhada com outros fluxos (`RESEND_API_KEY`, `docs/agentes/servicos.md:85`), lida em `supabase/functions/send-scheduled-reports/index.ts:44`.
