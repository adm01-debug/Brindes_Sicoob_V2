# ADM-26 — CMS: abas SEO, Visual e Seções sem efeito no site

- Origem: CMS e Marketing (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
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

- **Fechado em 2026-12-17 — 'Seções' entrou no site.** O renderizador público
  `src/components/cms/CmsSections.tsx` monta as seções ativas de `cms_sections` na home
  (`src/pages/Index.tsx`, logo abaixo do carrossel de banners), na ordem de `sort_order`:
  tipo `texto` desenha título/subtítulo/corpo/imagem/link do JSON `content`, tipo `html`
  desenha o HTML livre. Seção ativa sem conteúdo (ou com `content.hide_home`) não vira bloco
  vazio na página. O admin (`SectionsTab` em `src/pages/admin/AdminCMSPage.tsx`) deixou de ser
  somente leitura: "Nova Seção" e o lápis, que não tinham handler, agora abrem
  `CmsSectionFormDialog` (criar/editar), e há exclusão com confirmação. Cada escrita invalida
  o cache (`useInvalidarCms` em `src/hooks/useCMS.ts`), então a home reflete a edição sem
  recarregar. Verificado: `tsc --noEmit -p tsconfig.app.json` exit 0 e
  `tests/components/cms/CmsSections.test.tsx` (4 casos: renderiza texto, não renderiza vazio,
  ignora seção sem conteúdo, renderiza html) verde.

## Fechamento (2026-12-24)

**Nada faltava em funcionalidade.** Conferido no código: a PR #1036 (`90a0d386a`) já entregou tudo —
`CmsSections.tsx` é importado em `src/pages/Index.tsx:17` e renderizado em `:315`, lendo `cms_sections`
por `useCMS.ts:45-57` (`is_active = true`, ordenado por `sort_order`), com 4 casos em
`tests/components/cms/CmsSections.test.tsx`. A frase "nenhum componente público o renderiza" estava
desatualizada.

**O que faltava de verdade:** `SecaoHtml` fazia `dangerouslySetInnerHTML={{ __html: html }}` cru. O HTML
vem do CMS (administrador), mas a home é pública — um `<script>` ou `onerror` gravado no CMS rodava no
navegador de qualquer visitante. Corrigido com `DOMPurify.sanitize(html)` (já é dependência do projeto,
`package.json:271`).

**Evidência:** caso novo "sanitiza o HTML do CMS antes de renderizar na página pública" em
`tests/components/cms/CmsSections.test.tsx` → **9/9** em `tests/components/cms/`. Prova negativa: trocando
`DOMPurify.sanitize(html)` por `html`, **1 falha**. Restaurado → 9/9.

**Residual:** `useCMS` ainda lê `cms_sections` com `select("*")`; nada quebra, mas expõe colunas
internas ao cliente. Fora do escopo desta ficha.
