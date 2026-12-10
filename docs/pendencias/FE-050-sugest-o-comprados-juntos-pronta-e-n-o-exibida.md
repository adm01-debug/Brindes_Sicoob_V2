# FE-050 — Sugestão "comprados juntos" pronta e não exibida

- Origem: 5. Carrinho (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: perde-se aumento de ticket por venda cruzada com dado real.

## Estado real conferido

FrequentlyBoughtTogetherCard.tsx (src/components/products/FrequentlyBoughtTogetherCard.tsx:17-19) consome useProductRecommendations com dado real de pedidos (timesOrderedTogether) e esta importado e renderizado em src/pages/ProductDetail.tsx:378, dentro da pagina de produto.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/products/FrequentlyBoughtTogetherCard.tsx usa o hook useProductRecommendations (dado real) e e importado e renderizado em src/pages/ProductDetail.tsx:31,378.
