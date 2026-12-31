# DOC-27 — Sistema de notificações multicanal (e-mail, SMS, WhatsApp, push, "Não perturbe", resumo)

- Origem: Tema C — docs/NOTIFICATION_SYSTEM.md e e-mail (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: G
- Impacto no negocio: o usuário configura e-mail ou WhatsApp e nada chega. Quem liga "Não perturbe" ou "Resumo" deixa de receber os avisos que dependem dessa função.

## Estado real conferido

**RESOLVIDO — não era "só toggle": existe transporte, worker e fuso.** A ficha descrevia três lacunas; as três foram fechadas.

| Lacuna da ficha | Estado real |
| --- | --- |
| "transporte real por canal" | `notification-channels.ts:6` define `"app" \| "email" \| "whatsapp"`; `:25-26` só liga canal que o usuário autorizou em preferência |
| "worker das agendadas" | migration `20261130210000` (`:78,:85`) cria o cron `notification-queue-dispatch`, que chama a fila a cada 5 min |
| "fuso America/Sao_Paulo" | `notification-channels.ts:33` — `FUSO_HORARIO = "America/Sao_Paulo"`, aplicado em `send-notification/index.ts:82` no `timeZone` do envio |
| Preferências | `index.ts:90` lê `email_enabled, push_enabled, whatsapp_enabled, dnd_enabled, dnd_start, dnd_end, digest_enabled, digest_frequency` |

O que parecia "botão sem efeito" é a superfície de configuração: cada flag é lida pelo dispatcher. `DEFAULT_CHANNELS`
(\`:19`) entrega `app` + `email` para quem nunca configurou — não cai em silêncio.

## O que falta (auditoria)

Nada no despacho. O canal `sms` não existe, e a ficha não o exigia como obrigatório.

## Camadas afetadas

- supabase/functions/dispatch-notification-queue/{index.ts,notification-channels.ts}, supabase/migrations/20261130210000_dispatch_notification_queue.sql:78,85, supabase/functions/send-notification/index.ts:82

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
