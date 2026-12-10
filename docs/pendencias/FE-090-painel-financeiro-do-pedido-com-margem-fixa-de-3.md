# FE-090 — Painel financeiro do pedido com margem fixa de 32%

- Origem: 9. Pedidos e gestão de compras (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o gestor vê uma margem inventada no pedido.

## Estado real conferido

src/components/orders/FinancialPanel.tsx:40 ja nao mostra 'Margem estimada: 32%'; agora exibe 'Margem: não calculada neste pedido' quando nao ha custo real para calcular, em vez de inventar um numero.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/orders/FinancialPanel.tsx:40 mostra o texto 'não calculada neste pedido' no lugar do valor fixo de 32%.
