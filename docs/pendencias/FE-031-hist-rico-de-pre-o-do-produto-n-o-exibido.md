# FE-031 — Histórico de preço do produto não exibido

- Origem: 3. Produto (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o vendedor não consegue argumentar com a tendência de preço.

## Estado real conferido

O gráfico de histórico de preço já está na página de produto: `src/pages/ProductDetail.tsx:336` usa `useProductPriceHistory` e `:393` renderiza `<PriceHistoryChart>`, implementado no commit 16abbf46a ("feat: historico de preco do produto na tela (FE-031)", PR #529). A tabela `product_price_history` é populada por trigger (`supabase/migrations/20251227100008_product_price_history.sql:13-28`, `log_price_change()` em `products`).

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): O gráfico de histórico de preço já está na página de produto: `src/pages/ProductDetail.tsx:336` usa `useProductPriceHistory` e `:393` renderiza `<PriceHistoryChart>`, implementado no commit 16abbf46a ("feat: historico de preco do produto na tela (FE-031)", PR #529). A tabela `product_price_history` é populada por trigger (`supabase/migrations/20251227100008_product_price_history.sql:13-28`, `log_price_change()` em `products`).
