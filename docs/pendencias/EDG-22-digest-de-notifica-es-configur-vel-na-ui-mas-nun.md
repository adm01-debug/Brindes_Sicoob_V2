# EDG-22 — Digest de notificações configurável na UI, mas nunca enviado

- Origem: E-mail / notificação (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. `send-digest/index.ts` (comentário próprio cita EDG-22) agora chama
`public.build_pending_digests()` (migration `20261207170000_digest_notificacoes_produtor.sql`), que monta
uma linha `pending` em `notification_digests` por usuário com a preferência ligada. O envio em si é
`dispatch-notification-queue/queue-runner.ts` (já existia, respeita canal/DND, marca `sent`/`failed`,
loga `channel: email`). As duas pontas têm cron (`20261207170000` para gerar, `20261130210000` para
despachar). Cadeia completa: gerar → fila → enviar → marcar.

## O que falta (auditoria)

nada. Confirmado em produção (só leitura, 09/12/2026): as duas migrations aplicadas
(`schema_migrations`) e o job `digest-notifications` ativo (`cron.job`, `0 8 * * *`).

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
- FECHADO em 09/12/2026: implementado e ativo em produção.
