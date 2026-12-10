# ADM-03 — Marketing: Newsletter e Campanhas (menu leva a 404)

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: o menu de Marketing está quebrado e não existe captação de leads nem campanha ativa.

## Estado real conferido

As rotas `/admin/newsletter` e `/admin/campanhas` existem (src/routes/config/admin.ts:74-79) e estao no menu (SidebarReorganized.tsx:316-317) — o 404 original nao ocorre mais. AdminNewsletterPage.tsx so administra a lista de assinantes (import/exclusao manual, sem disparo de e-mail) e AdminCampanhasPage.tsx so gerencia CRUD de campanhas sem nenhum consumidor em banner/catalogo/site.

## O que falta (auditoria)

formulario publico de inscricao na newsletter; uso real das campanhas em algum ponto do site (banner, catalogo); disparo de e-mail para assinantes.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): Rotas registradas em src/routes/config/admin.ts:74-79 (`/admin/newsletter` -> AdminNewsletterPage, `/admin/campanhas` -> AdminCampanhasPage) e itens de menu em src/components/layout/SidebarReorganized.tsx:316-317. O 404 do menu nao existe mais. Mas: nao ha formulario publico de inscricao (grep por 'newsletter'/'subscribe' em src/pages/sicoob e src/pages/public nao retornou nada), nenhuma leitura de `campaigns`/`marketing_campaigns` fora de AdminCampanhasPage.tsx (sem uso em banner/catalogo), e AdminNewsletterPage.tsx:29-52 so faz CRUD manual de `newsletter_subscribers` (import/exclusao), sem disparo de e-mail.
