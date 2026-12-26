# DOC-23 — Notificações push (Web Push)

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: o gestor não é avisado de aprovações pendentes com o portal fechado.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

assinatura Web Push, persistência em `push_subscriptions` e envio pelo servidor.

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

## Fechamento (2026-12-27)

**As três camadas da ficha existem e estão ligadas ponta a ponta.**

| Camada | Onde | Prova |
| --- | --- | --- |
| Assinatura no navegador | `src/lib/push-subscription.ts` — `inscreverPush`, `desinscreverPush`, `inscricaoAtiva`, `pushSuportadoNoNavegador` | chamada por `src/hooks/usePushNotifications.tsx:54,190` e `src/components/security/PushNotificationSettings.tsx:61` |
| Persistência | `push_subscriptions` — migrations `005_push_subscriptions`, `20251227100003`, `20261125133000` (hardening de initplan), `20261129120000` (push real para notificações de negócio) | scenario `tests/scenarios/push-subscriptions-initplan.scenario.mjs` |
| Envio pelo servidor | `supabase/functions/_shared/web-push.ts` (`enviarPush`), usado por `send-notification/index.ts:256` e `process-queue/index.ts:94` | `tests/lib/web-push.test.ts` |

Suíte dos dois testes de lib: **21/21**.

**NÃO VERIFICADO:** a chave VAPID precisa estar configurada no ambiente das functions — sem credencial
no Supabase nesta sessão não foi possível conferir o par em produção (relacionado a ADM-22).
