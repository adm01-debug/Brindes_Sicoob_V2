# ADM-41 — "Alertas inteligentes" com lista fixa (e órfão)

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o alerta proativo de operação planejado não existe.

## Estado real conferido

**RESOLVIDO, e o órfão também.** A lista literal ("3 pedidos em produção há mais de 5 dias", "Meta… 85%") virou
consulta real, e o widget deixou de existir sem tela:

| Peça | Onde |
| --- | --- |
| Regras | `src/hooks/bi/useSmartAlerts.ts` — pedido parado em produção (`PRODUCTION_STALL_DAYS = 5`), andamento da meta (`GOAL_PROGRESS_ALERT_PCT = 85`) e variação do volume de pedidos (`VOLUME_WINDOW_DAYS = 7`) |
| Dados | consulta em `sicoob_orders` + `admin_settings` (meta), não número fixo |
| Exibição | `SmartAlertsWidget` registrado no dashboard personalizável (`CustomizableDashboard.tsx:26,69`, chave `smart-alerts`) |
| Teste | `tests/hooks/bi/smart-alerts.test.ts` — as regras puras rodam sem banco |

Cada alerta leva `href` para o operador ir direto ao ponto que o gerou. Resultado vazio é resultado legítimo: sem
pedido parado, nenhum alerta inventado.

## O que falta (auditoria)

Nada. Nada pendente. O alerta proativo de operação existe e aparece no painel que o usuário já usa.

## Camadas afetadas

- src/hooks/bi/useSmartAlerts.ts, src/components/dashboard/SmartAlertsWidget.tsx, src/pages/CustomizableDashboard.tsx:26,69, tests/hooks/bi/smart-alerts.test.ts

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
