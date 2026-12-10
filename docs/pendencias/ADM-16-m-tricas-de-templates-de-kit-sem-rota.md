# ADM-16 — Métricas de templates de kit sem rota

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: não se mede quais kits sugeridos vendem.

## Estado real conferido

A rota `/admin/kit-templates/metricas` existe (admin.ts:122-123, KitTemplatesMetricsPage) e tem item de menu 'Métricas de templates' (SidebarReorganized.tsx:381).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Rota registrada: src/routes/config/admin.ts:122-123 `/admin/kit-templates/metricas` -> KitTemplatesMetricsPage. Item de menu 'Métricas de templates' em SidebarReorganized.tsx:381, ao lado de 'Templates de kit' (380).
