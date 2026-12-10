# SIC-042 — /gestor/compras com indicadores fixos e botão sem ação

- Origem: 5. Carrinho/pedido (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o gestor vê pendências e verba inventadas e clica num botão que não faz nada.

## Estado real conferido

RESOLVIDO. GestorComprasMetrics.tsx substitui os números fixos por dados reais (useManagerDashboardStats + usePurchasingMetrics), com os quatro estados tratados (sem cooperativa, carregando, erro com retry, verba vazia). Os botões sem ação da tela hoje são Links reais para /gestor/aprovacoes e /gestor (GestorCompras.tsx:76,89).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/pages/GestorCompras.tsx:13,65 renderiza GestorComprasMetrics (número real, não fixo). src/components/sicoob/GestorComprasMetrics.tsx:9-17 (comentário já documenta a correção), usa useManagerDashboardStats/usePurchasingMetrics com 4 estados tratados: sem cooperativa (:120-126), carregando (:128-136 e :72-78), erro com botão 'Tentar novamente' (:138-152 e :80-93) e verba vazia. Os botões antigos sem ação viraram Links reais: GestorCompras.tsx:76-79 para '/gestor/aprovacoes' e :89-92 para '/gestor'.
