# DB-24 — RPCs de notificação duplicadas e não usadas

- Origem: Notificações (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: baixo; manutenção dupla da regra de "Não perturbe".

## Estado real conferido

As RPCs de notificação passaram a ser usadas em vez de removidas: src/hooks/orders/useOrderNotifications.ts:47 chama supabase.rpc('mark_notification_read', ...) e linha 64 chama supabase.rpc('mark_all_notifications_read'); src/components/notifications/SystemAlertsSection.tsx cita get_unread_count/mark_notification_read/mark_all_notifications_read como as RPCs em uso pela tela.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/hooks/orders/useOrderNotifications.ts:47 e :64 chamam supabase.rpc('mark_notification_read'/'mark_all_notifications_read'); SystemAlertsSection.tsx cita as mesmas RPCs (+ get_unread_count) como as em uso pela tela — decisão foi usar, não remover.
