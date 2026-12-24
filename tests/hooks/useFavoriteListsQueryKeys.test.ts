import { describe, expect, it } from 'vitest';
import {
  favoriteItemsQueryKey,
  favoriteListsQueryKey,
  favoriteTrashQueryKey,
} from '@/hooks/useFavoriteLists';

/**
 * FE-112: o cache de favoritos vazava entre contas. As chaves eram globais
 * (["favorite-lists"], ["favorite-items", listId]) e o QueryClient vive em escopo
 * de modulo (src/App.tsx), sobrevivendo ao logout SPA; com o padrao global
 * `refetchOnMount: false` (src/lib/query-config.ts), o login seguinte na mesma aba
 * era SERVIDO com as listas da conta anterior.
 *
 * Este arquivo recupera a intencao do teste que a PR #112 trouxe e que se perdeu
 * quando a PR foi fechada sem merge.
 */
describe('chaves de cache dos favoritos', () => {
  it('separa as listas por usuario', () => {
    expect(favoriteListsQueryKey('user-a')).not.toEqual(favoriteListsQueryKey('user-b'));
  });

  it('separa os itens por usuario, mesmo na mesma lista', () => {
    expect(favoriteItemsQueryKey('user-a', 'lista-1')).not.toEqual(
      favoriteItemsQueryKey('user-b', 'lista-1'),
    );
  });

  it('separa os itens por lista, dentro do mesmo usuario', () => {
    expect(favoriteItemsQueryKey('user-a', 'lista-1')).not.toEqual(
      favoriteItemsQueryKey('user-a', 'lista-2'),
    );
  });

  it('separa a lixeira por usuario', () => {
    expect(favoriteTrashQueryKey('user-a')).not.toEqual(favoriteTrashQueryKey('user-b'));
  });

  it('nao devolve a mesma chave para sessao anonima e usuario real', () => {
    expect(favoriteListsQueryKey(null)).not.toEqual(favoriteListsQueryKey('user-a'));
    expect(favoriteListsQueryKey(undefined)).toEqual(favoriteListsQueryKey(null));
  });

  it('mantem o prefixo, para as invalidacoes por prefixo de outros hooks', () => {
    // src/hooks/useFavoriteQuickAdd.ts:214-215 invalida por ["favorite-items"] e
    // ["favorite-lists"]; o React Query casa por prefixo, entao o escopo por
    // usuario nao pode mudar o primeiro segmento.
    expect(favoriteListsQueryKey('user-a')[0]).toBe('favorite-lists');
    expect(favoriteItemsQueryKey('user-a', 'lista-1')[0]).toBe('favorite-items');
    expect(favoriteTrashQueryKey('user-a')[0]).toBe('favorite-trash');
  });

  it('e estavel entre chamadas, para nao refazer query a cada render', () => {
    expect(favoriteListsQueryKey('user-a')).toEqual(favoriteListsQueryKey('user-a'));
    expect(favoriteItemsQueryKey('user-a', 'lista-1')).toEqual(
      favoriteItemsQueryKey('user-a', 'lista-1'),
    );
  });
});
