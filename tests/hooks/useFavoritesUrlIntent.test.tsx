/**
 * O link da notificação de queda de preço (`/favoritos?filter=drops`) precisa ser
 * entendido pela tela: até agora a query string era ignorada e o usuário caía na
 * lista normal, sem ver o que tinha baixado de preço.
 */
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mocks.navigate };
});

import {
  lerIntencaoDeFavoritos,
  useFavoritesUrlIntent,
} from '@/hooks/useFavoritesUrlIntent';

describe('lerIntencaoDeFavoritos', () => {
  it('entende o link da notificação de queda de preço', () => {
    expect(lerIntencaoDeFavoritos('?filter=drops')).toEqual({
      onlyPriceDrops: true,
      listId: null,
    });
  });

  it('entende a lista pedida no link', () => {
    expect(lerIntencaoDeFavoritos('?filter=drops&list=abc-123')).toEqual({
      onlyPriceDrops: true,
      listId: 'abc-123',
    });
  });

  it('ignora filtro desconhecido e lista vazia', () => {
    expect(lerIntencaoDeFavoritos('?filter=outro&list=%20')).toEqual({
      onlyPriceDrops: false,
      listId: null,
    });
    expect(lerIntencaoDeFavoritos('')).toEqual({ onlyPriceDrops: false, listId: null });
  });
});

function wrapper(rota: string) {
  return ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[rota]}>{children}</MemoryRouter>
  );
}

describe('useFavoritesUrlIntent', () => {
  it('devolve a intenção e limpa o parâmetro já consumido da URL', () => {
    mocks.navigate.mockClear();

    const { result } = renderHook(() => useFavoritesUrlIntent(), {
      wrapper: wrapper('/favoritos?filter=drops'),
    });

    expect(result.current).toEqual({ onlyPriceDrops: true, listId: null });
    expect(mocks.navigate).toHaveBeenCalledWith('/favoritos', { replace: true });
  });

  it('preserva os outros parâmetros da URL ao limpar', () => {
    mocks.navigate.mockClear();

    renderHook(() => useFavoritesUrlIntent(), {
      wrapper: wrapper('/favoritos?filter=drops&busca=caneca'),
    });

    expect(mocks.navigate).toHaveBeenCalledWith('/favoritos?busca=caneca', { replace: true });
  });

  it('não mexe na URL quando o link não pede nada', () => {
    mocks.navigate.mockClear();

    const { result } = renderHook(() => useFavoritesUrlIntent(), {
      wrapper: wrapper('/favoritos'),
    });

    expect(result.current).toEqual({ onlyPriceDrops: false, listId: null });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
