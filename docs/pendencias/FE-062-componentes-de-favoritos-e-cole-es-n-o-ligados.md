# FE-062 — Componentes de favoritos e coleções não ligados

- Origem: 6. Favoritos e coleções (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: favoritar sempre cai na lista padrão.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

ligar o seletor de lista no coração do card ou remover.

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

- **PRONTO (23/12/2026).** Toda a camada de favoritos esta ligada; o item especifico da ficha ("favoritar
  sempre cai na lista padrao") foi resolvido por outro agente e conferido agora.

| Peca | Onde e usada |
|---|---|
| `FavoritePickerFlow` (escolha da lista ao favoritar) | `src/pages/Index.tsx:14,192` — montado no catalogo; dentro dele, `QuickListPicker` |
| `FavoriteListsSidebar` | `src/pages/FavoritesPage.tsx:36,524` |
| `FavoritesViewHeader` (exportar, apresentar, heatmap) | `src/pages/FavoritesPage.tsx:38,764` |
| `FavoritesHeatmap` | `FavoritesViewHeader.tsx:7,70` |
| `ExportFavoritesButton` | `FavoritesViewHeader.tsx:6,59` |
| `FavoritesTrashView`, `PriceDropBadge`, `CreateListDialog`, `ItemNoteEditor` | `FavoritesPage.tsx` |

O comentario de cabecalho do proprio `FavoritePickerFlow.tsx:1-9` registra a causa que a auditoria viu: o hook
`useFavoriteQuickAdd` ja sinalizava `picker-needed`, mas a tela resolvia com um toast pedindo Shift+clique — por
isso o favorito caia sempre na lista padrao. Agora abre o seletor com as listas em que o produto ja esta
marcadas.
