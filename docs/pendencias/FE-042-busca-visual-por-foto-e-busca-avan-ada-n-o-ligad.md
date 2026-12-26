# FE-042 — Busca visual por foto e busca avançada não ligadas

- Origem: 4. Busca (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o vendedor não consegue achar o similar a partir da foto que o cliente mandou.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

incluir o botão de câmera na busca e testar a função.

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

- PRONTO (23/12/2026). A ficha estava desatualizada: o botao de camera esta ligado na busca.

| Peca | Evidencia |
|---|---|
| Botao de camera | `src/components/search/AdvancedSearch.tsx:54` — `<VisualSearchButton onResultsFound={...} />` dentro da barra de busca |
| Import | `src/components/search/AdvancedSearch.tsx:8` — `import { VisualSearchButton } from "./VisualSearchButton"` |
| Resultado | `src/components/search/AdvancedSearch.tsx:28` — prop `onVisualSearchResults`, propagada para a pagina |
| Dialogo de resultado | `src/components/search/VisualSearchResultsDialog.tsx` |
| Paleta global | `src/components/search/GlobalSearchPalette.tsx:8-10,49` — mesmo fluxo na busca global |

A pagina `src/pages/AdvancedSearchPage.tsx` documenta o comportamento em texto para o usuario
(`:37` "por texto, por voz ou enviando uma foto do item"; `:53` "O icone de camera compara uma foto sua
com o catalogo"). A funcao existe, esta ligada e tem UI de resultado.
