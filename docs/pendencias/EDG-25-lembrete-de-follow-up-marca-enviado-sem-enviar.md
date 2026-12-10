# EDG-25 — Lembrete de follow-up marca "enviado" sem enviar

- Origem: E-mail / notificação (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: orçamentos sem visualização do cliente esfriam sem alerta ao vendedor.

## Estado real conferido

quote-followup-reminders/index.ts:94-137 notifica o vendedor via workspace_notifications + push antes de marcar is_sent=true; cron sicoob-quote-followup ativo em produção (confirmado em cron.job).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): quote-followup-reminders/index.ts:94-108 agora grava o lembrete em workspace_notifications (o sino do app) e só segue se a inserção funcionar; linha 112-121 também enfileira push via RPC enqueue_notification_push; follow_up_reminders.is_sent só é marcado true (linha 123-137) depois que a notificação foi gravada com sucesso — se falhar, `continue` e a próxima execução tenta de novo. Cron 'sicoob-quote-followup' confirmado ATIVO em produção via query a cron.job (schedule '20 6 * * *', active=true). tests/scenarios/followup-auditoria-cron.mjs passa 9/9.
