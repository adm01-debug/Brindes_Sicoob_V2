# ADM-41 — "Alertas inteligentes" com lista fixa (e órfão)

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o alerta proativo de operação planejado não existe.

## Estado real conferido

RESOLVIDO — implementado por agente anterior e conferido no codigo

## O que falta (auditoria)

regras reais (atraso de pedido, estoque, meta) e um lugar de exibição.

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

- RESOLVIDO

## Verificação (dev sênior, branch copilot/chore-stub5-241223-2000)

A ficha dizia "lista fixa e órfão". Hoje existem regras reais e local de exibição:

- `src/hooks/bi/useSmartAlerts.ts` lê `sicoob_orders` e `admin_settings` e deriva quatro regras com dado de
  verdade: produção parada (`:62`), aprovação pendente (`:77`), meta mensal atingida/próxima (`:90`) e
  mudança de ritmo (`:108`). Resultado vazio é resultado legítimo, não mock.
- Exibição: `src/components/dashboard/SmartAlertsWidget.tsx` (usado em `CustomizableDashboard.tsx:26`) e
  `src/components/orders/SmartAlertsPanel.tsx`. O widget documenta em `:9-11` que mostra "nada pendente"
  quando não há ocorrência, em vez de inventar alerta.
- Teste: `tests/hooks/bi/smart-alerts.test.ts`.

Órfão deixou de ser: o widget está montado no painel personalizável.
