# FE-095 — "Gestão de Compras" com indicadores inventados e aprovação em lote sem ação

- Origem: 9. Pedidos e gestão de compras (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o gestor da cooperativa toma decisões olhando números falsos.

## Estado real conferido

KPIs fictícios removidos; `GestorComprasMetrics` usa `usePurchasingMetrics`/`useManagerDashboardStats` com dados reais de pedidos e verba (com estados de carregando/erro/sem-verba). Aprovação em lote funcional via `sicoobOrderService.approveOrdersBulk`, que aplica a mesma autorização por alçada do servidor (migration 20261202170000), reportando sucessos/falhas por pedido.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): `src/components/sicoob/GestorComprasMetrics.tsx:1-9` documenta a correção: 'valores fictícios fixos ("85%", "R$ 450.000,00"), removidos por serem falsos' e usa dados reais via `useManagerDashboardStats` e `usePurchasingMetrics` (hooks em src/hooks/sicoob/), renderizado em `src/pages/GestorCompras.tsx:13,63`. A aprovação em lote é real: `src/pages/sicoob/orders/OrdersPage.tsx:205-213` chama `sicoobOrderService.approveOrdersBulk(selectedOrderIds)` (src/services/sicoob/orderService.ts:278-291), que atualiza o status de cada pedido via `updateOrderStatus`, sujeito à mesma checagem de alçada reforçada no servidor pela migration 20261202170000.
