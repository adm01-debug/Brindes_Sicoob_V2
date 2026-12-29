import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

// Mock dependencies
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null, role: 'vendedor', isLoading: false, profile: null }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({ insert: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) }),
  },
}));

import { useFavorites } from '@/hooks/useFavorites';

describe('useFavorites', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('initializes with empty favorites', () => {
    const { result } = renderHook(() => useFavorites());
    expect(result.current.favorites).toEqual([]);
    expect(result.current.favoriteCount).toBe(0);
  });

  it('adds a favorite', () => {
    const { result } = renderHook(() => useFavorites());
    act(() => { result.current.addFavorite('prod-1'); });
    expect(result.current.favoriteCount).toBe(1);
    expect(result.current.isFavorite('prod-1')).toBe(true);
  });

  it('does not duplicate favorites', () => {
    const { result } = renderHook(() => useFavorites());
    act(() => { result.current.addFavorite('prod-1'); });
    act(() => { result.current.addFavorite('prod-1'); });
    expect(result.current.favoriteCount).toBe(1);
  });

  it('removes a favorite', () => {
    const { result } = renderHook(() => useFavorites());
    act(() => { result.current.addFavorite('prod-1'); });
    act(() => { result.current.removeFavorite('prod-1'); });
    expect(result.current.favoriteCount).toBe(0);
    expect(result.current.isFavorite('prod-1')).toBe(false);
  });

  it('toggles a favorite', () => {
    const { result } = renderHook(() => useFavorites());
    act(() => { result.current.toggleFavorite('prod-1'); });
    expect(result.current.isFavorite('prod-1')).toBe(true);
    act(() => { result.current.toggleFavorite('prod-1'); });
    expect(result.current.isFavorite('prod-1')).toBe(false);
  });

  it('clears all favorites', () => {
    const { result } = renderHook(() => useFavorites());
    act(() => { result.current.addFavorite('prod-1'); });
    act(() => { result.current.addFavorite('prod-2'); });
    act(() => { result.current.clearFavorites(); });
    expect(result.current.favoriteCount).toBe(0);
  });

  it('persists to localStorage', () => {
    const { result } = renderHook(() => useFavorites());
    act(() => { result.current.addFavorite('prod-1'); });
    const stored = JSON.parse(localStorage.getItem('product-favorites') || '[]');
    expect(stored).toHaveLength(1);
    expect(stored[0].productId).toBe('prod-1');
  });

  it('loads from localStorage on init', () => {
    localStorage.setItem('product-favorites', JSON.stringify([
      { productId: 'prod-x', addedAt: '2026-01-01T00:00:00Z' },
    ]));
    const { result } = renderHook(() => useFavorites());
    expect(result.current.isFavorite('prod-x')).toBe(true);
  });

  // Casos de resiliencia do armazenamento local, vindos de
  // src/tests/hooks/useFavorites.test.ts (fora do diretorio unico, PLC-16).
  describe('armazenamento local corrompido', () => {
    const STORAGE_KEY_LEGADO = 'product-favorites';
    const ADDED_AT = '2026-10-06T12:00:00.000Z';

    it('descarta um payload inválido sem quebrar o estado da página', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ productId: 'produto-1' }));

      const { result } = renderHook(() => useFavorites());

      await waitFor(() => expect(result.current.isLoaded).toBe(true));

      expect(result.current.favorites).toEqual([]);
      expect(result.current.favoriteCount).toBe(0);
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it('mantém itens válidos do armazenamento local', async () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([
        { productId: 'produto-1', addedAt: ADDED_AT },
      ]));

      const { result } = renderHook(() => useFavorites());

      await waitFor(() => expect(result.current.isLoaded).toBe(true));

      expect(result.current.favorites).toEqual([
        { productId: 'produto-1', addedAt: ADDED_AT },
      ]);
    });

    it('preserva os favoritos válidos quando a lista contém itens corrompidos', async () => {
      const valid = { productId: 'produto-1', addedAt: ADDED_AT };
      localStorage.setItem(STORAGE_KEY, JSON.stringify([valid, null, { productId: '' }]));

      const { result } = renderHook(() => useFavorites());

      await waitFor(() => expect(result.current.isLoaded).toBe(true));
      expect(result.current.favorites).toEqual([valid]);
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')).toEqual([valid]);
    });
    });
  });
});
