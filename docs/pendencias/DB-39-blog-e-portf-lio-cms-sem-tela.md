# DB-39 — Blog e portfólio (CMS) sem tela

- Origem: Catálogo (Banco e migrations)
- Status auditoria: NAO_INICIADA | Prioridade: P3 | Esforco: M
- Impacto no negocio: conteúdo de marketing (cases e notícias) planejado para o portal não existe.

## Estado real conferido

PARCIAL — o admin existia, o site público não.

O que já estava pronto: tabela `blog_posts` (migration `20260504190214_*`) com
RLS de leitura pública para `is_published = true`; `src/hooks/useBlogPosts.ts`
(listar/salvar/excluir); `src/components/admin/cms/BlogPostsTab.tsx` e
`BlogPostFormDialog.tsx`; rota `/admin/cms` registrada em
`src/routes/config/public.ts`? não — em `src/routes/config/admin.ts:91`.

O que faltava: **nenhuma rota pública**. Um `grep -rn blog src/routes` devolvia
zero. Os posts eram criados e publicados, e não existia endereço para o cliente
ou o marketing abrirem. A RLS "public read for published posts" era o único lado
que já contava com o site.

## O que foi entregue

- `src/hooks/usePublishedBlogPosts.ts` — leitura pública; filtra
  `is_published = true` e exige `published_at` (rascunho agendado não aparece).
- `src/pages/BlogPage.tsx` — listagem `/blog` em grade, com imagem, categoria,
  resumo, data em PT-BR, skeleton de carregamento, estado vazio e estado de erro.
- `src/pages/BlogPostPage.tsx` — leitura `/blog/:slug`, com título/descrição no
  `Helmet` para SEO, data, imagem e conteúdo em parágrafos; 404 amigável quando o
  slug não existe ou o post foi despublicado.
- Rotas `public.ts` e entradas `public` na matriz de RBAC.

## O que NAO foi coberto

- O conteúdo é renderizado como texto com quebras de linha, não markdown nem
  HTML — renderizar HTML vindo do banco exigiria sanitização e foi deixado de
  fora de propósito.
- **NÃO VERIFICADO** em execução: sem sessão no navegador, a listagem e a leitura
  foram provadas por typecheck, lint (0 erros) e os checkers de rota.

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

- PRONTO
