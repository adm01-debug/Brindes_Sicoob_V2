# FE-009 — 35 rotas sem nenhum ponto de entrada na navegação

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum — a única página genuinamente inalcançável (`/dropbox`) já ganhou entrada
  de menu.

## Estado real conferido

O doc original não lista as 35 rotas, e o histórico não preserva a lista — diff exato impossível. Medi
as 144 rotas atuais de `src/routes/config/*.ts` contra toda navegação real (sidebar, command
palette/spotlight, `navigate()`, `<Link to=`, geradores de link público, e `/admin/rbac-rotas`, que
lista e linka cada rota do catálogo de auditoria em 2 saltos — `AdminRbacRoutesPage.tsx:353`). Resultado:
**143 têm entrada real** e **1 era genuinamente órfã** (`/dropbox`).

**Correção em relação à primeira passada deste ticket (mesmo dia):** cheguei a classificar 7 rotas
(`/public/colecao/:token`, `/public/comparativo/:token`, `/public/dossie/:token`,
`/public/favoritos/:token`, `/public/kit/:token`, `/public/orcamento/:token/aprovacao`,
`/approve/:token`) como "duplicatas mortas" por não encontrar nenhum `Link`/`navigate()` interno
gerando essas URLs. **Errado** — são aliases **intencionais** com teste e2e dedicado provando que são
suportados de propósito: `e2e/quote-approval.spec.ts:66` (`"should handle /approve/:token alias"`),
`e2e/flows/27-aprovacao-orcamento.spec.ts` (fluxo completo em `/public/orcamento/:token/aprovacao`),
`e2e/routes/public/approve.spec.ts`, `e2e/protected-routes.spec.ts:35`,
`tests/routes/app-router-parity.test.tsx:39,45-48`, `tests/scenarios/aprovacao-publica-roteamento.mjs:10`
e documentados em `docs/ROUTES.md:104,111-114`. Prováveis links já enviados a clientes reais antes da
URL curta existir — "sem link interno" não prova "morta" para rota pública com token. Nenhuma remoção
foi aplicada.

`/dropbox` (`src/routes/config/products.ts:78`, componente `DropboxBrowserPage`, integração documentada
em `docs/agentes/servicos.md:90`) era a única sem nenhuma entrada: zero menção em sidebar, spotlight,
`route-matrix.ts` ou qualquer `navigate()`/`Link` em `src/`. Corrigido: entrada "Dropbox" adicionada ao
grupo "Ferramentas" do menu (`SidebarReorganized.tsx`, ícone `Cloud`). Desde 31/12/2026 ela aparece só para
`supervisor` e `dev`, o mesmo papel que a função `dropbox-list` exige.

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
- PARCIAL em 2026-12-10 (medido byte a byte contra as 144 rotas atuais, não as 35 originais — lista
  original perdida): primeira passada errou ao classificar 7 rotas `/public/*`/`/approve/:token` como
  "duplicatas mortas" — são aliases intencionais com cobertura e2e própria, não tocadas.
- FECHADO/RESOLVIDO em 2026-12-10 (correção da mesma tarde): só `/dropbox` era genuinamente órfã;
  entrada de menu adicionada em `SidebarReorganized.tsx` (grupo Ferramentas). As outras 143 rotas já
  tinham caminho de navegação real.
