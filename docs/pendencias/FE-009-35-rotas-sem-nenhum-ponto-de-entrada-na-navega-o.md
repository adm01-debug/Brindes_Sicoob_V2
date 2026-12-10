# FE-009 — 35 rotas sem nenhum ponto de entrada na navegação

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: 1 página funcional inalcançável sem digitar a URL; 7 rotas são registros mortos
  (apontam para o mesmo componente de uma rota real que já tem link).

## Estado real conferido

O doc original não lista as 35 rotas, e o histórico não preserva a lista — diff exato impossível. Medi
as 144 rotas atuais de `src/routes/config/*.ts` contra toda navegação real (sidebar, command
palette/spotlight, `navigate()`, `<Link to=`, geradores de link público, e `/admin/rbac-rotas`, que
lista e linka cada rota do catálogo de auditoria em 2 saltos — `AdminRbacRoutesPage.tsx:353`). Resultado:
**136 têm entrada real** (a maioria do número original de "35 sem entrada" já tinha caminho indireto),
**7 são duplicatas mortas** e **1 é órfã de verdade**:

- `/public/colecao/:token`, `/public/comparativo/:token`, `/public/dossie/:token`,
  `/public/favoritos/:token`, `/public/kit/:token`, `/public/orcamento/:token/aprovacao` e
  `/approve/:token` (`src/routes/config/public.ts:45,73,77,81,85,89,93`) apontam para o **mesmo
  componente** de uma rota já alcançável por link real (`/colecao-publica/:token`,
  `/comparar-publica/:token`, `/dossie/:token`, `/lista-publica/:token`, `/kit/:token`,
  `/proposta/:token` — confirmado em `ShareCollectionDialog.tsx:43,67`,
  `ShareComparisonDialog.tsx:59`, `ShareDossierButton.tsx:23`, `ShareListDialog.tsx:26`,
  `KitShareLinkDialog.tsx:178`, `QuoteShareDialog.tsx:25`/`useQuoteApproval.ts:25`). Nada gera link
  para a forma `/public/...` ou `/approve/...` — são registros de rota extras, não funcionalidade
  invisível.
- `/dropbox` (`src/routes/config/products.ts:78`, componente `DropboxBrowserPage`) é a única
  genuinamente sem nenhuma entrada: zero menção em sidebar, spotlight, `route-matrix.ts` ou qualquer
  `navigate()`/`Link` em `src/`.

## O que falta (auditoria)

1. Remover as 7 rotas duplicadas mortas em `src/routes/config/public.ts` (ou documentar por que
   coexistem com a forma curta, se houver link externo histórico que dependa delas).
2. Decidir sobre `/dropbox`: adicionar entrada de navegação (ex.: menu de integrações) ou remover a
   rota — decisão de produto, não técnica.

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
- PARCIAL em 2026-12-10 (medido byte a byte contra as 144 rotas atuais, não as 35 originais
  — lista original perdida): o número real de problema é 8, não 35 — 7 rotas duplicadas mortas
  (`/public/*`, `/approve/:token`) e 1 órfã de verdade (`/dropbox`). As outras 136 já tinham entrada
  real, direta ou em 2 saltos via `/admin/rbac-rotas`.
