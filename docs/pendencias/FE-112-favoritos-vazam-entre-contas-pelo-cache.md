# FE-112 — Favoritos vazam entre contas pelo cache

- Origem: Auditoria de PRs descartadas (18/12/2026) — PRs #112 e #119, fechadas sem merge
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: trocar de conta na mesma aba servia as listas de favoritos da conta anterior. O
  usuario seguinte via, nomeadas, as listas de quem saiu.

## Estado real conferido (18/12/2026)

Dois agentes diferentes acharam a mesma coisa, em PRs diferentes, e as duas foram fechadas sem merge. A
refutacao adversarial tentou derrubar o achado e falhou nas duas.

Medido em `origin/main` 88b3640ea:

- `src/hooks/useFavoriteLists.ts:48-52` usava chaves **globais**: `["favorite-lists"]`,
  `["favorite-items", listId]`, `["favorite-trash"]`. Nenhuma carrega o `user.id`.
- `signOut` (`src/contexts/AuthContext.tsx:432-456`) limpa perfil, papeis, AAL, recem-vistos, registro de
  rotas, metricas de UX e prewarm, mas **nao** chama `queryClient.clear()`, `resetQueries` nem
  `removeQueries`. `clearSensitiveBrowserData` (`src/lib/auth/sensitive-browser-data.ts`) so toca
  `localStorage`/`sessionStorage`.
- O `QueryClient` e unico e criado em **escopo de modulo** (`src/App.tsx:45`, usado em `:195`), logo
  sobrevive ao logout de SPA — nao ha `window.location` no caminho de logout.
- **Agravante:** o padrao global e `refetchOnMount: false` (`src/lib/query-config.ts`), entao no login
  seguinte o dado obsoleto era **servido sem refetch**; so o `gcTime` o removeria, por tempo.

## O que foi feito

Chave com dono, exportada para poder ser testada:

```ts
favoriteListsQueryKey(userId)  // ["favorite-lists", userId ?? "anon"]
favoriteItemsQueryKey(userId, listId)  // ["favorite-items", userId ?? "anon", listId ?? "none"]
favoriteTrashQueryKey(userId)  // ["favorite-trash", userId ?? "anon"]
```

Os tres hooks (`useFavoriteLists`, `useFavoriteListItems`, `useFavoriteTrash`) passam a derivar a chave de
`user?.id`. **O primeiro segmento nao mudou**, entao as invalidacoes por prefixo de outros hooks
(`src/hooks/useFavoriteQuickAdd.ts:214-215`) continuam valendo sem alteracao.

Teste: `tests/hooks/useFavoriteListsQueryKeys.test.ts` — recupera a intencao do arquivo de mesmo nome que
a PR #112 trouxe e que se perdeu quando ela foi fechada.

## O que falta (fora do escopo desta ficha)

A limpeza geral do `QueryClient` no logout protegeria **todo** cache, nao so favoritos. Nao cabe aqui
porque `AuthProvider` e montado em dois lugares e um deles (`src/AuthEntry.tsx:63`) **nao tem**
`QueryClientProvider` acima — `useQueryClient()` dentro do `AuthProvider` quebraria a tela de login. Fica
como ficha propria: ver "Proximos passos".

## Criterio de aceite

- [x] Chave de listas, itens e lixeira carrega o `user.id`.
- [x] Sessao anonima nao compartilha chave com usuario real.
- [x] Prefixo preservado: invalidacao de `useFavoriteQuickAdd` segue funcionando.
- [x] Testes existentes de favoritos sem regressao (5 arquivos, 23 testes).

## Estado final

- RESOLVIDO em 18/12/2026. Vazamento fechado na origem (a chave). A limpeza global do cache no logout
  segue pendente, registrada acima.
