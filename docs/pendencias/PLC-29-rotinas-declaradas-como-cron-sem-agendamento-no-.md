# PLC-29 — Rotinas declaradas como cron sem agendamento no repositório

- Origem: C. Banco de dados e paridade GitHub × Supabase (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: lembretes de follow-up de orçamento, relatórios agendados e alertas de queda de preço não são enviados, e vendas podem ser perdidas sem que ninguém perceba.

## Estado real conferido

As três rotinas citadas no doc (lembrete de follow-up de orçamento, relatórios agendados e alerta de queda de preço) estão com `cron.schedule` via migrations no padrão Vault (20261122180000, 20261201220000, 20261202013000) e confirmadas ativas em produção via `cron.job`: sicoob-quote-followup, scheduled-reports-worker + sicoob-monthly-health-report, e sicoob-price-watchers — todas `active=true`.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/migrations/20261202013000_agenda_followup_e_auditoria_de_dono.sql, 20261201220000_agenda_watchers_de_preco.sql e 20261122180000_schedule_scheduled_reports_worker.sql usam `cron.schedule` lendo `vault.decrypted_secrets` (padrão idêntico ao de 20260923140000). Confirmado que estão na main (`git merge-base --is-ancestor` retornou true) e aplicadas no banco oficial: a query `SELECT jobname, schedule, active FROM cron.job` (via MCP supabase_db_query no projeto cfmzkthhgliqelozlmwu) mostra os 3 jobs ativos: `sicoob-quote-followup` (20 6 * * *), `sicoob-monthly-health-report` (10 7 1 * *) + `scheduled-reports-worker` (*/10 * * * *), e `sicoob-price-watchers` (40 5 * * *), todos com active=true.
