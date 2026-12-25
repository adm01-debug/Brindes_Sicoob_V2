# SIC-120 — Relatório Sicoob sem paginação e sem os recortes planejados

- Origem: 13. Relatórios/dashboards para cooperativa (Fluxos Sicoob)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: relatórios de períodos grandes saem truncados sem aviso.

## Estado real conferido

PARCIAL (25/12/2026): a tela pagina os pedidos, filtra por campanha e separa confirmados, em aberto e
cancelados/rejeitados (`src/lib/sicoob/ordersReport.ts`). Falta o recorte por categoria de produto:
`sicoob_order_items` não tem categoria, exige mapear `product_id` pelo catálogo.

## O que falta (auditoria)

paginar e exportar em lote; recortes por campanha (SIC-031) e categoria; parciais e cancelados reconciliados.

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

- PARCIAL: falta o recorte por categoria
