# ADM-35 — Notificação de "pico sazonal" disparada por dado simulado

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. A regra saiu do hook client-side (`useSeasonalPeakNotifications.ts`, que disparava só
quando alguém abria a tela de BI daquele cliente) e passou a rodar por cron
(`dispatch_seasonal_peak_reminders()`, job `sicoob-seasonal-peak-reminders`, confirmado **ativo** em
produção, `10 11 * * *`). A RPC nova (`get_client_seasonality_para_lembrete`) lê `quotes` direto — dado
real, não mais a simulação do front — então a pergunta "não notificar quando `isMock`" fica sem objeto:
não há mais caminho de dado simulado nessa notificação. Migration aplicada: `20261207380000` (republicação
corrigindo um bug de tipo `uuid`/`text` da original `20261204231000`, que nunca chegou a aplicar).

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
- FECHADO em 09/12/2026: cron ativo em produção, confirmado ao vivo.
