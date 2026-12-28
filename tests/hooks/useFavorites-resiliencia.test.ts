import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/useProductAnalytics', () => ({
  useProductAnalytics: () => ({ trackProductView: vi.fn() }),
}));

vi.mock('@/utils/haptics', () => ({
  Haptics: { impactLight: vi.fn(), impactMedium: vi.fn(), notificationSuccess: vi.fn() },
}));

import { useFavoritesStore } from '@/stores/useFavoritesStore';

const STORAGE_KEY = 'product-favorites';
const ADDED_AT = '2026-10-06T12:00:00.000Z';

// Este arquivo cobria o hook `useFavorites`, duplicata do `useFavoritesStore`
// sem consumidor (ADM-33): o store e o codigo que roda em producao.
async function carregarStore() {
  vi.resetModules();
  const mod = await import('@/stores/useFavoritesStore');
  return mod.useFavoritesStore;
}

describe('useFavoritesStore', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it('descarta um payload inválido sem quebrar o estado da página', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ productId: 'produto-1' }));

    const store = await carregarStore();
    const { favorites, favoriteCount, isLoaded } = store.getState();

    expect(isLoaded).toBe(true);
    expect(favorites).toEqual([]);
    expect(favoriteCount).toBe(0);
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('mantém itens válidos do armazenamento local', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([
      { productId: 'produto-1', addedAt: ADDED_AT },
    ]));

    const store = await carregarStore();

    expect(store.getState().isLoaded).toBe(true);
    expect(store.getState().favorites).toEqual([
      { productId: 'produto-1', addedAt: ADDED_AT },
    ]);
  });

  it('preserva os favoritos válidos quando a lista contém itens corrompidos', async () => {
    const valid = { productId: 'produto-1', addedAt: ADDED_AT };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([valid, null, { productId: '' }]));

    const store = await carregarStore();

    expect(store.getState().isLoaded).toBe(true);
    expect(store.getState().favorites).toEqual([valid]);
  });
});
