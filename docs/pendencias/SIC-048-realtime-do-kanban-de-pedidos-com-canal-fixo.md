# SIC-048 — Realtime do Kanban de pedidos com canal fixo

- Origem: 5. Carrinho/pedido (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: risco de o Kanban parar de atualizar com duas abas ou telas abertas.

## Estado real conferido

RESOLVIDO. src/services/sicoob/commonService.ts:35 monta o canal realtime com um UUID por montagem (`sicoob-orders-realtime:${crypto.randomUUID()}`), igual ao padrão já usado no Kanban de orçamentos — duas abas abertas não colidem mais no mesmo canal fixo.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/services/sicoob/commonService.ts:35 usa `.channel(\`sicoob-orders-realtime:${crypto.randomUUID()}\`)` — canal exclusivo por montagem, não mais fixo.
