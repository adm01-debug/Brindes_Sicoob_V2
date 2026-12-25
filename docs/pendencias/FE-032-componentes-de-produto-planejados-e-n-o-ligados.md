# FE-032 — Componentes de produto planejados e não ligados

- Origem: 3. Produto (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: código pronto parado. A personalização direto na página do produto encurtaria o caminho até a proposta.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

decidir entre ligar (ex.: configurador inline e barra de vistos recentemente) ou remover.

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

- **PRONTO (23/12/2026).** Os dois exemplos que a auditoria citou estao ligados, e o resto da familia de
  componentes de produto tambem.

| Componente | Onde aparece |
|---|---|
| Barra de vistos recentemente (`RecentlyViewedPopover`) | `src/components/catalog/CatalogHeader.tsx:3,152` — no cabecalho do catalogo, ate 10 itens |
| Configurador inline de preco (`InlinePriceCalculator`) | `src/components/products/ProductQuickActions.tsx:9,52` — abre no dialogo "Tabela de Precos" do card |
| Personalizacao no produto (`ProductCustomizationOptions`) | `src/components/quotes/QuoteProductCustomization.tsx:15` |
| Acoes do card (`ProductCardActions`) | `src/components/products/ProductCard.tsx:30` |
| Barra de acoes em lote (`BulkActionBar`) | `src/components/replenishments/ReplenishmentProductGrid.tsx:8,254` — favoritar, comparar, colecionar, carrinho e orcamento em lote |
| Compra conjunta (`FrequentlyBoughtTogetherCard`) | `src/pages/ProductDetail.tsx:31,380` |

**Nada a remover.** O unico sem consumidor e `ProductHoverPreview`, e o proprio `ProductCard.tsx:248-249`
documenta a decisao: a pre-visualizacao em hover foi substituida pelo fluxo do card, e o componente segue
reexportado. Fica registrado aqui, nao e trabalho perdido.
