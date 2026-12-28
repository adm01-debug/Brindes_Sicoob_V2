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
| Monitor de erros (QA-62/EDG-43) | `20261204120000_agenda_monitor_de_erros.sql` + `20261206233000` — **agendado, mas a edge `error-monitor`
  nunca foi criada em produção** (teto do plano Supabase, ver EDG-55) |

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

## Estado final (28/12/2026)

**Esta ficha estava errada.** Ela afirma que `connections-health-check` não tem migration de
agendamento. Tem: `supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql:246-277`
agenda o job a cada 15 minutos (`7,22,37,52 * * * *`), chamando
`public.dispatch_sicoob_connections_health_check()`, e a mesma migration **verifica por asserção**
(linhas 435-457) que o job existe, está ativo, com essa cadência e esse comando — se não estiver,
a migration falha em vez de passar em silêncio. Se o Vault não estiver configurado, não agenda e
avisa; e se houver job agendado sem Vault válido, a migration também falha.

Também trata o caso de reaplicação: `cron.unschedule` roda antes do `cron.schedule`, então aplicar
duas vezes mantém um job só, nunca dois.

**Verificação:** `scripts/qa/simular-agenda-health-check.py`, rodado em `postgres:16-alpine`
descartável com `cron`/`vault`/`net` mínimos e aplicando o bloco real da migration — **8 casos, todos
aprovados**: sem Vault não cria job; com Vault cria exatamente 1; cadência de 15 min; comando correto;
job ativo; reaplicar não duplica; a asserção passa com a cadência certa e **derruba a migration** com
cadência errada. Ligado em `ci.yml` e `sicoob-ci.yml`.

**O que continua aberto e não é agendamento:** `cleanup-novelties` só sai com a despublicação real
(EDG-32/EDG-55, bloqueado pelo teto de funções do Supabase); `error-monitor` está agendado mas a edge
nunca subiu em produção (mesmo bloqueio, EDG-55); e `supabase/cron/cron-config.sql` é script manual
legado fora de `supabase/migrations/` — apagar é limpeza, não bug, e fica para quando EDG-55 liberar.
