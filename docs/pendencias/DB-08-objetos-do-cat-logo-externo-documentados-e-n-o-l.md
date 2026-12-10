# DB-08 — Objetos do catálogo externo documentados e não ligados à interface

- Origem: Catálogo (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: G
- Impacto no negocio: o vendedor não tem filtro de estoque, histórico de preço nem painel de qualidade do catálogo que o documento prometia.

## Estado real conferido

Os quatro itens que o doc listava como pendentes de decisão/ligação já estão no código e navegáveis: filtro de estoque em tempo real e alertas de baixo estoque no catálogo, histórico de preço em ProductDetail, e painel de qualidade do catálogo com rota própria e item de menu em /admin/qualidade-catalogo.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Filtro de estoque em tempo real: src/hooks/useCatalogFiltering.ts:142-147 (stockFilter com inStock/minStock). Alertas de baixo estoque: src/components/inventory/StockAlertDialogs.tsx e StockDashboard.tsx. Histórico de preço: src/pages/ProductDetail.tsx:28,336 usa useProductPriceHistory. Painel de qualidade de catálogo: src/pages/admin/AdminQualidadeCatalogoPage.tsx, roteado em src/routes/config/admin.ts:42-43 (/admin/qualidade-catalogo) e com entrada no menu em SidebarReorganized.tsx:292.
