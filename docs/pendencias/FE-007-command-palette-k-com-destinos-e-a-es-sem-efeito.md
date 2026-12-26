# FE-007 — Command palette (⌘K) com destinos e ações sem efeito

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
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

- RESOLVIDO
