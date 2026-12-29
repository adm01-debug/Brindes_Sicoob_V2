# FE-007 — Command palette (⌘K) com destinos e ações sem efeito

- Origem: 1. Rotas e navegação (Frontend núcleo)
<<<<<<< HEAD
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
=======
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
>>>>>>> origin/main
- Impacto no negocio: o atalho "power user" leva a erros e ações mortas.

## Estado real conferido

**RESOLVIDO.** `Ctrl+K` navega de verdade: cada resultado carrega `href` e o handler chama a rota.

| Peça | Onde |
| --- | --- |
| Roteamento | `AdvancedSearch.tsx:107` — `handleSelect` chama `routeSearchResult({ result, navigate, ... })` e fecha o dropdown |
| Teclado | `:119` — setas e `Enter` passam pelo mesmo `handleSelect`, então teclado e clique não divergem |
| Palette | `GlobalSearchPalette.tsx:32` — `search.handleSelect(result.href)`; a view (`View.tsx:231,245,311,363`) recebe `onSelect: (href: string) => void` e usa o `href` do resultado, não um destino fixo |
| Histórico | `addToHistory` grava o que foi aberto, alimentando as sugestões |

Antes o destino era fixo, o que dava a impressão de busca que "não faz nada". Agora o seletor sai do resultado.

## O que falta (auditoria)

Nada. Clique e teclado levam ao destino real do item.

## Camadas afetadas

- src/components/search/GlobalSearchPalette.tsx:32, src/components/search/GlobalSearchPaletteView.tsx:231,245,311,363, src/components/search/AdvancedSearch.tsx:107

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

<<<<<<< HEAD
- NAO INICIADO

- **PRONTO (conferido em codigo e teste).** Dos tres pontos da ficha, os tres estao fechados na `main`:
  1. **Destinos reais.** Todas as 13 rotas citadas em `commandActions.tsx` existem nos modulos de
     `src/routes/config/` ou em `App.tsx` (167 rotas no total) — conferido `/filtros`, `/novidades`,
     `/colecoes`, `/estoque`, `/ajuda`, `/relatorios/sicoob`, `/admin/cadastros`, `/admin/temas`,
     `/comparar`, `/simulador`, `/orcamentos/novo`, `/orcamentos` e `/`.
  2. **Atalhos que respondem.** `GlobalCommandBar.tsx:99-114` mapeia cada `shortcut` anunciado para a acao
     correspondente; antes so Ctrl/Cmd+K respondia e o resto da folha era morta. O comentario no codigo
     registra a correcao.
  3. **Ancora `#atalhos`.** `navigate` do react-router ignora o fragmento, entao `/ajuda#atalhos` abria o topo
     e a acao parecia morta; `:68-80` resolve isso explicitamente. A secao existe em
     `HelpCenterPage.tsx:109` (`<Card id="atalhos">`) e `:214` (`#atalhos-rapidos`).
  4. **`path` preenchido** em toda acao de navegacao, o que alimenta `filterByRoutePermission` (RBAC).
- **Exportacao:** "Salvar pagina como PDF" e "Imprimir" chamam `window.print()` (`commandActions.tsx:216,226`)
  — comportamento real, nao placeholder.
- **Testes:** `tests/components/command/GlobalCommandBar.test.tsx` (8) e
  `tests/components/help-center-shortcuts.test.ts` (3) — **11/11 verdes** em 18/12/2026.

=======
- RESOLVIDO
>>>>>>> origin/main
