# ADM-32 — "Qualidade do catálogo" com percentuais inventados (e órfão)

- Origem: Dev tools, telemetria e IA (administração) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: o gestor não sabe quantos produtos estão sem foto ou categoria.

## Estado real conferido

RESOLVIDO: `src/lib/external-db/catalog-quality.ts` faz contagem real (sem foto/categoria/descrição/SKU duplicado) com varredura paginada; rota `/admin/qualidade-catalogo` registrada em `src/routes/config/admin.ts:42` e no submenu Cadastros. Commit a80007a52 (#522).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/lib/external-db/catalog-quality.ts (criado no commit a80007a52, #522) faz varredura paginada real do catálogo contando produtos sem foto, sem categoria, sem descrição e SKUs duplicados — substitui os percentuais fixos (`catalogSize*0.02` etc.) citados no doc. Rota nova confirmada em src/routes/config/admin.ts:42 ('/admin/qualidade-catalogo'); src/pages/admin/AdminQualidadeCatalogoPage.tsx existe no repo hoje.
