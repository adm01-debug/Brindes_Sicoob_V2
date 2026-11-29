# ADM-22 — Push de segurança só com a aba aberta (sem Web Push)

- Origem: Usuários, papéis e segurança (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: M
- Impacto no negocio: o alerta de login suspeito só chega se o portal estiver aberto.

## Estado real conferido

PARCIAL: o emissor Web Push existe e funciona (`src/lib/push-subscription.ts`, `src/lib/sw-register.ts`, `supabase/functions/_shared/web-push.ts`, `send-notification` com `enviarParaDispositivos`). O que faltava era o elo: nada chamava a edge. A PR #510 liga os triggers de notificacao ao funil `enqueue_notification_push` (migration ainda nao aplicada). Bloqueio externo: as variaveis `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` nao existem nos secrets do repo nem no Vault - sem elas a edge registra `skipped` com motivo `VAPID nao configurado` e nenhum push sai. `push_subscriptions` esta com 0 linhas porque ninguem assinou ainda.

NAO IMPLEMENTADO

## O que falta (auditoria)

Web Push real com service worker, chaves VAPID e envio no servidor.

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
