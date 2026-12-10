# FE-004 — Itens da sidebar sem rota

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: Marketing (newsletter/campanhas) e as evidências de QA aparecem no menu e dão 404.

## Estado real conferido

Marketing (Newsletter, Campanhas) e Evidências QA já têm rota dedicada e registrada no router. SidebarReorganized.tsx:316-317,357-361 apontam para /admin/newsletter, /admin/campanhas e /admin/qa/release-evidences; src/routes/config/admin.ts:73-80 e src/routes/config/dev.ts:63-66 registram essas rotas com os componentes AdminNewsletterPage, AdminCampanhasPage e ReleaseEvidencesPage, incluídas em App.tsx via adminRoutes/devRoutes. Não há 404 nesses itens hoje.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): SidebarReorganized.tsx:316-317 lista 'Newsletter' (href /admin/newsletter) e 'Campanhas' (href /admin/campanhas); src/routes/config/admin.ts:73-80 registra as duas rotas apontando para AdminNewsletterPage e AdminCampanhasPage. 'Evidências QA' (SidebarReorganized.tsx:357-361, href /admin/qa/release-evidences) está registrada em src/routes/config/dev.ts:63-66 (ReleaseEvidencesPage). Todas essas rotas entram no router via App.tsx (import de adminRoutes/devRoutes). Não há mais 404: cada item do menu citado no doc tem rota real com guard.
