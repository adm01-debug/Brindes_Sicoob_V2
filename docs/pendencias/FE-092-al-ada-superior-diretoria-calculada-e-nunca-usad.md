# FE-092 — Alçada superior (diretoria) calculada e nunca usada

- Origem: 9. Pedidos e gestão de compras (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: pedidos grandes não sobem para a diretoria como a regra prevê.

## Estado real conferido

Teto de alçada superior configurável por cooperativa (`cooperativas.alcada_superior_threshold`), lido por `useBoardCeiling` e aplicado no fluxo de pedido: `OrderDetailPage.tsx` escala automaticamente para `escalated_to_board` quando o total excede o teto (src/services/sicoob/orderService.ts:262). Desde a migration 20261202170000, a checagem também vale na autorização do servidor (`sicoob_actor_can_approve`), bloqueando perfis operacionais de aprovar pedido acima do teto mesmo fora da tela.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): A alçada de diretoria está implementada e configurável por cooperativa, não mais 'calculada e nunca usada'. `cooperativas.alcada_superior_threshold` (coluna numérica, default R$50.000) é lida por `useBoardCeiling` (src/hooks/sicoob/useBoardCeiling.ts:8-23). `OrderDetailPage.tsx` (src/pages/sicoob/orders/OrderDetailPage.tsx:182-207) escala automaticamente o pedido para `escalated_to_board` via `sicoobOrderService.escalateAboveBoardCeiling` (src/services/sicoob/orderService.ts:262-266) quando o total excede o teto, e mostra alerta 'Decisão da Diretoria'. A regra foi reforçada no servidor em supabase/migrations/20261202170000_sicoob_alcada_superior_na_autorizacao.sql, que altera `sicoob_actor_can_approve()` para exigir `p_board_only=true` (ou perfil admin/dev/supervisor) quando `total_amount > alcada_superior_threshold`; o comentário da migration cita explicitamente que a regra existia no cliente/consulta mas 'não executava' antes dessa correção.
