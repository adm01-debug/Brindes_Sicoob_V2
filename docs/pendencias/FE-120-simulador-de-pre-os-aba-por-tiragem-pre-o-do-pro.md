# FE-120 — Simulador de Preços, aba "Por Tiragem": preço do produto e seleção ignorados

- Origem: 12. Simulador e preços (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a comparação por tiragem mostra só a gravação, sem o custo do produto.

## Estado real conferido

`QuantityPriceCalculator` usa o preço real do produto selecionado via busca no catálogo (`selectedProduct.price`) e trata preço indisponível com alerta dedicado; a issue está referenciada e resolvida no próprio comentário do código (src/components/pricing/QuantityPriceCalculator.tsx:27-28).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Comentário direto no código confirma a correção: `src/components/pricing/QuantityPriceCalculator.tsx:27-28` — 'FE-120: o produto vem do ProductSearch deste componente, com o price/priceAvailable reais do catálogo. As props productBasePrice/onSelectTechnique foram removidas...'. O componente usa `selectedProduct.price` (linha 86) do produto selecionado via busca real, e bloqueia a simulação quando `priceAvailable === false` (linha 110, `PrecoIndisponivelAlert`).
