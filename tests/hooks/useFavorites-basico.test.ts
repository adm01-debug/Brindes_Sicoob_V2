import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useFavoritesStore } from '@/stores/useFavoritesStore';

// Este arquivo cobria o hook `useFavorites`, que era duplicata de
// `useFavoritesStore` e nao tinha nenhum consumidor (ADM-33). O store e quem
// roda em producao, entao a cobertura veio para ca junto com a unica funcao
// exclusiva do hook, `getFavoriteProductsFromMap`.
describe('useFavoritesStore', () => {
  const reset = () => {
    localStorage.clear();
    useFavoritesStore.setState({ favorites: [], favoriteCount: 0, isLoaded: false });
  };

  beforeEach(reset);
  afterEach(() => localStorage.clear());

  it('inicia sem favoritos', () => {
    expect(useFavoritesStore.getState().favorites).toEqual([]);
    expect(useFavoritesStore.getState().favoriteCount).toBe(0);
  });

  it('adiciona favorito', () => {
    useFavoritesStore.getState().addFavorite('prod-1');
    expect(useFavoritesStore.getState().favoriteCount).toBe(1);
    expect(useFavoritesStore.getState().isFavorite('prod-1')).toBe(true);
  });

  it('nao duplica favorito', () => {
    const { addFavorite } = useFavoritesStore.getState();
    addFavorite('prod-1');
    addFavorite('prod-1');
    expect(useFavoritesStore.getState().favoriteCount).toBe(1);
  });

  it('remove favorito', () => {
    const { addFavorite, removeFavorite } = useFavoritesStore.getState();
    addFavorite('prod-1');
    removeFavorite('prod-1');
    expect(useFavoritesStore.getState().favoriteCount).toBe(0);
    expect(useFavoritesStore.getState().isFavorite('prod-1')).toBe(false);
  });

  it('alterna favorito', () => {
    const { toggleFavorite } = useFavoritesStore.getState();
    toggleFavorite('prod-1');
    expect(useFavoritesStore.getState().isFavorite('prod-1')).toBe(true);
    toggleFavorite('prod-1');
    expect(useFavoritesStore.getState().isFavorite('prod-1')).toBe(false);
  });

  it('limpa todos os favoritos', () => {
    const { addFavorite, clearFavorites } = useFavoritesStore.getState();
    addFavorite('prod-1');
    addFavorite('prod-2');
    clearFavorites();
    expect(useFavoritesStore.getState().favoriteCount).toBe(0);
  });

  it('persiste no localStorage', () => {
    useFavoritesStore.getState().addFavorite('prod-1');
    const stored = JSON.parse(localStorage.getItem('product-favorites') || '[]');
    expect(stored).toHaveLength(1);
    expect(stored[0].productId).toBe('prod-1');
  });

  it('resolve produtos favoritos pelo mapa do chamador', () => {
    const { addFavorite, getFavoriteProductsFromMap } = useFavoritesStore.getState();
    addFavorite('prod-1');
    addFavorite('prod-2');
    const produtos = getFavoriteProductsFromMap((ids: string[]) => ids.map((id) => ({ id })));
    expect(produtos.map((p) => p.id).sort()).toEqual(['prod-1', 'prod-2']);
  });
});
