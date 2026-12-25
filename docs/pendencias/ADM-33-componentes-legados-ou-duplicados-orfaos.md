# ADM-33 — Componentes legados ou duplicados órfãos

**Status:** PRONTO
**Prioridade:** P3
**Camada:** frontend
**Branch:** `copilot/chore-stub5-241223-2000` (commit `c7586519a`)

## Problema

Hooks e componentes sem nenhum consumidor acumulam manutenção dupla: a versão
morta é editada por engano e o código que roda em produção fica sem cobertura de
teste.

## Varredura

Método: para cada arquivo, procurar o nome do módulo em `src/` excluindo o
próprio arquivo.

| Diretório | Órfãos |
| --- | --- |
| `src/pages` | 0 |
| `src/components/admin` | 0 |
| `src/components/mockup` | 0 |
| `src/components/compare` | 0 |
| `src/hooks` | **5** |

## Cinco hooks órfãos e o que foi feito

| Hook morto | Duplicata viva | Função exclusiva do morto |
| --- | --- | --- |
| `useFavorites` (124 l.) | `useFavoritesStore` (zustand, 132 l.) | `getFavoriteProductsFromMap` |
| `useComparison` (141 l.) | `useComparisonStore` (zustand, 186 l.) | `getCompareProductsFromMap` |
| `useColors` | re-export de `useColorSystem` | nenhuma |
| `useTechniquePricingOptions` | `useTechniquePricing` | `getTableForSelection` ≡ `findMatchingTable` |
| `useSearchSuggestion` | `sugerirCorrecao` chamado direto | nenhuma |

Regra de zero perda aplicada: nenhuma função exclusiva foi descartada. As duas
que só existiam nas cópias mortas foram **portadas para os stores**, que são o
código consumido em produção.

- `src/stores/useFavoritesStore.ts:38` (interface) e `:132` (implementação)
- `src/stores/useComparisonStore.ts` — `getCompareProductsFromMap`, após `getCompareVariant`

`useTechniquePricingOptions` era a versão anterior de `useTechniquePricing`: o
vivo está em `src/hooks/useTechniquePricing.ts:35` e expõe `findMatchingTable`
(`:170`), exatamente o que o morto chamava de `getTableForSelection`. É o que
`CustomizationOptions.tsx:91,96` usa.

`useSearchSuggestion` cobria PLB-03 ("Você quis dizer…"), já implementado em dois
pontos reais que chamam `sugerirCorrecao` direto: `SmartSearchInput.tsx:355` e
`CatalogContent.tsx:197`.

## Testes

Os testes cobriam os hooks mortos — ou seja, o código de produção estava sem
cobertura. Foram reescritos contra os stores:

- `tests/hooks/useComparison.test.tsx` — 3 testes, inclui `getCompareProductsFromMap`
- `tests/hooks/useFavorites-basico.test.ts` — 8 testes, inclui `getFavoriteProductsFromMap`
- `tests/hooks/useFavorites-resiliencia.test.ts` — 3 testes de payload corrompido

## Verificação

- `npx tsc --noEmit` → exit 0
- `npx vitest run tests/hooks/` → 218 arquivos, 1324 testes passando
- Varredura de órfãos em `src/hooks` após as remoções → nenhum resultado

## Fora de escopo (herdado, não introduzido aqui)

`tests/components/search/SmartSearchInput.test.tsx` — "mantém o callback de voz
estável" falha também sem estas mudanças (confirmado com `git stash`).
