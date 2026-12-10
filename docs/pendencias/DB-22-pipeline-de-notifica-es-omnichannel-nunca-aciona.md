# DB-22 — Pipeline de notificações omnichannel nunca acionado (DND, resumo e canais sem efeito)

- Origem: Notificações (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. Worker agendado confirmado **ativo** em produção: job `notification-queue-dispatch`
(`cron.job`, `*/5 * * * *`) roda `dispatch-notification-queue`, cujo `queue-runner.ts` despacha
`scheduled_notifications` (DND vencido) e `notification_digests` (resumo, ver EDG-22), registra
`channel: "email"` real no log e marca `sent`/`failed`. Mesma evidência de ADM-27/EDG-22.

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
- FECHADO em 09/12/2026: worker ativo em produção, confirmado ao vivo.
