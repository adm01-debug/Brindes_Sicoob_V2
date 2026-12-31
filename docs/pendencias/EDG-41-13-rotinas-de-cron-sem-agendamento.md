# EDG-41 — 13 rotinas "de cron" sem agendamento

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: baixo — os 9 casos do levantamento original têm correção no código; 2 ainda não
  chegaram a produção por motivo fora deste item (ver abaixo).

## Estado real conferido (09/12/2026)

Das 9 linhas do levantamento original (`docs/execucao/lacunas-funcionalidades-2026-10-11.md`, seção G-02),
todas têm migration de agendamento em `supabase/migrations/` (2 linhas do original compartilham 1
migration, por isso a tabela abaixo tem 8 entradas):

| Caso | Migration |
|---|---|
| Relatórios agendados (EDG-24/DB-40/FE-151/PLC-29) | `20261122180000_schedule_scheduled_reports_worker.sql` |
| Follow-up de orçamento + auditoria de órfãos (EDG-25/DB-40, DOC-30/EDG-42) | `20261202013000_agenda_followup_e_auditoria_de_dono.sql` |
| Alertas de queda de preço (DB-05/FE-061/EDG-07) | `20261201220000_agenda_watchers_de_preco.sql` |
| Digest de notificações (EDG-22) | `20261207170000_digest_notificacoes_produtor.sql` |
| Relatório mensal (DOC-34) | `20261203020000_doc34_relatorio_mensal_persistencia_e_cron.sql` |
| `cleanup-security-logs-daily` com nome errado (DB-32) | `20261207190000_corrigir_checks_hardening_db32.sql` — ver DB-32 |
| Limpeza do cache de inteligência de mercado (DOC-25/DB-37) | `20261209260000_expurgo_cache_insights_ia.sql` (nesta sessão) — ver DB-37 |
| Monitor de erros (QA-62/EDG-43) | `20261226134300_edg43_monitor_unico_de_erros.sql` — roda em SQL, sem a edge `error-monitor`; pendente de aplicação |

## O que falta (auditoria)

aplicar em produção a migration desta sessão (dispatch `APLICAR`) e resolver EDG-55 para que `error-monitor`
deixe de falhar ao chamar o cron agendado.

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
- PARCIAL em 09/12/2026: todas agendadas no código; falta aplicar a migration desta sessão em produção e
  resolver EDG-55 para `error-monitor`.

- **Fechado em 2026-12-17, medido no banco de producao.** `select jobname, active from cron.job`
  devolve todas as rotinas deste item **agendadas e ativas**: `scheduled-reports-worker` (*/10),
  `sicoob-quote-followup` (20 6 * * *), `sicoob-ownership-audit` (50 6 * * *),
  `sicoob-price-watchers` (40 5 * * *), `digest-notifications` (0 8 * * *),
  `sicoob-monthly-health-report` (10 7 1 * *), `expurgo-cache-insights-ia` (41 3 * * *) e
  `sicoob-error-monitor` (*/10). `cron.job_run_details` das ultimas 48h **nao tem nenhuma
  execucao com status `failed`**. O unico residuo — a edge `error-monitor` nao estar publicada
  (HTTP 404) — e o teto de vagas do plano, e por isso segue no EDG-55, nao aqui.
- 26/12/2026 (EDG-43): o resíduo da edge `error-monitor` some com a migration `20261226134300` (monitor em
  SQL, pendente de aplicação); não depende mais do EDG-55.
