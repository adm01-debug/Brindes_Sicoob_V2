# ADM-47 — Detalhe de risco do produto usa dados gerados sem histórico

- Origem: Estoque e reposição (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: "dias até acabar" e "Classe A" podem ser inventados.

## Estado real conferido

ProductRiskDetail.tsx:93-95 mostra estado vazio real (RiskSemHistorico) quando não há movimentação, em vez do antigo isDemo com generateMock* denunciado no comentário de linha 85-91. Dias-até-acabar e Classe A vêm de hooks ligados a dados reais (useStockVelocity, useProductIntelligenceData).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/inventory/risk/ProductRiskDetail.tsx:85-95 define RiskSemHistorico, um estado vazio explícito para produto sem histórico de estoque ('Este produto ainda não tem movimentação registrada... não há risco a calcular'), substituindo o antigo generateMock*. Comentário no código (linhas 85-91) documenta a mudança. Classificação ABC vem de useProductIntelligenceData/mv_product_intelligence e tendência de useStockVelocity (linhas 23-31), não de dado sintético.
