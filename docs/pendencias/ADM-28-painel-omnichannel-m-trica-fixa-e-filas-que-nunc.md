# ADM-28 — Painel "Omnichannel": métrica fixa e filas que nunca andam

- Origem: Notificações e configurações (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: indicador de saúde inventado.

## Estado real conferido

RESOLVIDO em 14/12/2026 (#1025, `285796c6f`). O painel deixou de ter métrica fixa: `src/hooks/useNotificationOmnichannel.ts:6` lê `notification_digests`, `scheduled_notifications` e `notification_logs` filtrados por usuário; `src/components/settings/NotificationOmnichannelPanel.tsx:21-37` calcula a taxa de sucesso a partir dos logs (`notificationSuccessRate`) e a fila tem ação de cancelamento real. Zero número hardcode no arquivo.

## O que falta (auditoria)

nada — a lacuna foi fechada na #1025.

## Camadas afetadas

- `src/hooks/useNotificationOmnichannel.ts`
- `src/components/settings/NotificationOmnichannelPanel.tsx`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Somente leitura das tabelas de notificação sob RLS do próprio usuário; cancelamento grava `status = cancelled` em `scheduled_notifications`.

## Dependencias

- Nenhuma.

## Criterio de aceite

- Painel mostra 0% quando não há log de entrega, e a frase antiga "99.4%" não existe mais — conferido em `NotificationOmnichannelPanel.tsx:18-37`.

## Estado final

- RESOLVIDO (#1025, `285796c6f`).
