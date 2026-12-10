# ADM-26 — CMS: abas SEO, Visual e Seções sem efeito no site

- Origem: CMS e Marketing (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: M
- Impacto no negocio: o marketing edita SEO, cores e seções e nada aparece; o Google Analytics configurado não é carregado.

## Estado real conferido

PARCIAL: `seo_global` e `visual_identity` já são aplicados no app via `CmsConfigApplier` (montado em `src/App.tsx:199`) → `useCmsConfig` (`src/hooks/useCmsConfig.ts:119-161`), que seta meta keywords/og:image (`PageSEO.tsx`), carrega Google Analytics com IP anonimizado e aplica as variáveis CSS de marca. Resolvido no commit `d5c5e9b5e` (#771). Falta só 'Seções': `cms_sections` continua lido apenas em `AdminCMSPage.tsx`/`useCMS.ts` — nenhum componente público o renderiza.

## O que falta (auditoria)

renderizar as 'Seções' de conteúdo (`cms_sections`) no site público — hoje só aparecem na tabela do admin (`AdminCMSPage.tsx`). SEO/Visual/GA já estão aplicados de ponta a ponta.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): SEO e Visual resolvidos: src/App.tsx:199 monta <CmsConfigApplier/>; src/components/seo/CmsConfigApplier.tsx chama useCmsConfig() (src/hooks/useCmsConfig.ts), que lê cms_config.seo_global/visual_identity e aplica as variáveis CSS de marca --primary/--accent/--radius/--font-display (useCmsConfig.ts:119-139), carrega o Google Analytics com anonymize_ip (linhas 141-161) e alimenta src/components/seo/PageSEO.tsx (keywords/og:image), usado em ~30 páginas do site. Comentário no próprio código cita ADM-26 explicitamente; commit dentro de d5c5e9b5e (#771, linha 864 do corpo: 'feat(cms): aplicar SEO global, Google Analytics e identidade visual (ADM-26)'). Resta 'Seções': cms_sections só é lido em admin (src/hooks/useCMS.ts, src/pages/admin/AdminCMSPage.tsx) — grep no repo não encontra nenhum consumidor público, não há renderizador no site.
