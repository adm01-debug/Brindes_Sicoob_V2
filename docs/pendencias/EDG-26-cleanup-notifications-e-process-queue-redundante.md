# EDG-26 — `cleanup-notifications` e `process-queue` redundantes/vazias

- Origem: E-mail / notificação (Edge Functions e integrações)
- Status auditoria: STUB/MOCK | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum direto; ocupam capacidade e confundem a operação.

## Estado real conferido

Conferido em 09/12/2026 (produção, somente leitura): `process-queue` não tem cron
(`cron.job` sem comando que a cite); a fila agendada é entregue por
`dispatch-notification-queue` (cron `notification-queue-dispatch`, `*/5 * * * *`, último disparo
09/12 05:30 UTC); as RPCs de lease `claim_scheduled_notification` e `finish_scheduled_notification`
já existem em produção; `scheduled_notifications` está vazia.

Papel decidido: `process-queue` fica como utilitário manual (limpeza de lidas + contagem de pendentes),
sem cron. Ligá-la como segundo consumidor da fila duplicaria a entrega com o `dispatch-notification-queue`,
que lê `status='scheduled'` sem reservar a linha. Manifesto e `docs/EDGE_FUNCTIONS.md` corrigidos para
dizer isso; `tests/edge-functions/process-queue-papel.test.ts` impede agendá-la sem decisão do dono.
Continua em aberto (decisão do dono): adotar o lease no `dispatch-notification-queue` e só então
reaproveitar ou remover as funções de entrega não usadas em `process-queue/index.ts` e `contract.ts`.

Desde a `20261231134500` (31/12/2026, pendente de aplicação) `cleanup_old_notifications()` não apaga mais nada:
a regra do dono é guardar o histórico. A
`process-queue` deixou de chamá-la e responde `cleanup_ran: false`; a contagem de pendentes segue igual.

## O que falta (auditoria)

despublicar ambas (liberam vagas, EDG-55) ou dar a `process-queue` um papel real (ex.: despachante de EDG-23).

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
