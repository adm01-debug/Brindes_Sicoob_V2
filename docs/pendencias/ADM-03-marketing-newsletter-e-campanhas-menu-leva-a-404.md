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

## Remedição 2026-12-17 (verificação própria)

Disparo e captacao implementados; aguardando merge.

A funcionalidade nao existia de fato: nenhuma edge de envio (`newsletter-send`/`send-newsletter`/`campaign-send` = 404), nenhum formulario publico e `newsletter_subscribers`/`campaigns` com 0 linhas em producao.

Implementado na PR #996 (branch `claude/feat-adm03-disparo-newsletter-261217-1100`):
- edge `supabase/functions/send-newsletter/index.ts` (supervisor server-side, rate limit 5/h, lotes de 10, reusa `deliverTransactionalEmail`);
- `src/components/newsletter/NewsletterSignupSection.tsx` ligado na home (`src/pages/Index.tsx`);
- botao "Enviar campanha" em `src/pages/admin/AdminNewsletterPage.tsx` com auditoria `NEWSLETTER_SEND`;
- migration `20261213180000_adm03_newsletter_captacao.sql` corrige a policy anon `FOR ALL` com `qual=true` (anon podia SELECT/UPDATE/DELETE na lista de leads) para `INSERT` apenas.

Fica `PARCIAL` ate a PR mergear e a edge ser publicada (depende das vagas de Edge Function, #950).

Medicao contra `origin/main` (88742ea9c) nesta data.
