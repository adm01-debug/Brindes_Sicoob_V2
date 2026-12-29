/**
 * Aba "Base local" de /admin/cadastros: carregando, erro com tentar de novo, vazio e
 * tabela dos produtos gravados pela importação em massa.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const lib = vi.hoisted(() => ({ list: vi.fn(), remove: vi.fn() }));
vi.mock('@/lib/local-products', () => ({
  listLocalProducts: lib.list,
  deleteLocalProduct: lib.remove,
  LOCAL_PRODUCTS_LIST_LIMIT: 2,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { LocalProductsManager } from '@/components/admin/LocalProductsManager';

function renderManager() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LocalProductsManager />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  lib.list.mockReset();
  lib.remove.mockReset();
});

describe('LocalProductsManager', () => {
  it('mostra a tabela com os produtos da base local', async () => {
    lib.list.mockResolvedValue([
      { id: '1', sku: 'CAN-1', name: 'Caneca', sale_price: 12.5, stock_quantity: 3, is_active: true },
    ]);
    renderManager();
    expect(await screen.findByText('CAN-1')).toBeTruthy();
    expect(screen.getByText('Caneca')).toBeTruthy();
    expect(screen.getByText('Ativo')).toBeTruthy();
  });

  it('mostra o estado vazio com o caminho para importar', async () => {
    lib.list.mockResolvedValue([]);
    renderManager();
    expect(await screen.findByText(/Nenhum produto na base local/)).toBeTruthy();
    const link = screen.getByRole('link', { name: /importar planilha/i });
    expect(link.getAttribute('href')).toBe('/admin/cadastros/produtos/novo?tab=bulk');
  });

  it('mostra o erro e tenta de novo', async () => {
    lib.list.mockRejectedValueOnce(new Error('permission denied')).mockResolvedValue([]);
    renderManager();
    expect((await screen.findByRole('alert')).textContent).toContain('permission denied');
    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    await waitFor(() => expect(lib.list).toHaveBeenCalledTimes(2));
  });

  it('avisa quando a lista chega ao limite e foi cortada', async () => {
    lib.list.mockResolvedValue([
      { id: '1', sku: 'A', name: 'Um', sale_price: 1, stock_quantity: 0, is_active: true },
      { id: '2', sku: 'B', name: 'Dois', sale_price: 1, stock_quantity: 0, is_active: false },
    ]);
    renderManager();
    expect((await screen.findByRole('status')).textContent).toContain('Mostrando os 2 produtos mais recentes');
  });
});
