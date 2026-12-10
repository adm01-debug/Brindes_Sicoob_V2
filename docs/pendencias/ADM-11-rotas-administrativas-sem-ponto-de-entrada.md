# ADM-11 — Rotas administrativas sem ponto de entrada

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: ferramentas prontas (consumo de IA, limites de desconto, templates de kit, vídeos por variante) ficam invisíveis.

## Estado real conferido

Consumo de IA, Limites de desconto, Templates de kit, Metricas de templates e Videos por variante ja estao no menu (SidebarReorganized.tsx:294,342,379-381), cada um apontando para a rota correta.

## O que falta (auditoria)

`/admin/validade-precos` (PriceFreshnessSettings, dev.ts:79-81) continua sem ponto de entrada no menu; revisar se o guard (hoje DevRoute) e o correto para essa tela.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): Itens de menu adicionados em SidebarReorganized.tsx: 'Vídeos por variante' (294, `/admin/video-variantes`), 'Consumo de IA' (342, `/admin/consumo-ia`), 'Limites de desconto' (379, `/admin/limites-desconto`), 'Templates de kit' (380) e 'Métricas de templates' (381). Porem `/admin/validade-precos` (dev.ts:79-81, PriceFreshnessSettings) continua sem nenhuma entrada de menu (grep por 'validade-precos' no Sidebar nao retorna nada) — o alinhamento do guard tambem nao foi confirmado.
