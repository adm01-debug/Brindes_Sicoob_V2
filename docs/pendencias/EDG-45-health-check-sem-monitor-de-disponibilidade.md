# EDG-45 — `health-check` sem monitor de disponibilidade

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: indisponibilidade do portal ou do catálogo não gera aviso.

## Estado real conferido

Monitor de disponibilidade ativo em produção: cron.job 'sicoob-portal-health-probe'/'...-collect' rodando a cada 5 min; query real em 2026-12-10 mostra health_probe_runs recebendo status_code=200 a cada ciclo. 3 falhas seguidas disparam notificação para admins em workspace_notifications (migration 20261207260000, função collect_sicoob_portal_health()).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/migrations/20261207260000_edg45_monitor_de_disponibilidade.sql cria probe_sicoob_portal_health()/collect_sicoob_portal_health(), tabela public.health_probe_runs e cron.job 'sicoob-portal-health-probe' (*/5min) + 'sicoob-portal-health-collect'. Query real em produção (cfmzkthhgliqelozlmwu) via supabase_db_query em 2026-12-10 mostra 9 das últimas 10 sondas com status_code=200 a cada 5 minutos (00:05 a 00:50 UTC), e o código dispara aviso em workspace_notifications após 3 falhas seguidas.
