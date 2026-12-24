/**
 * Entrada e estados da tela /admin/validade-precos:
 * - o editor de validade do produto leva o admin (supervisor ou acima, como a
 *   AdminRoute) à tela de todos os overrides, com ou sem papel dev;
 * - a tela mostra erro com "Tentar novamente" quando a consulta falha.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const auth = { isAdmin: true, isDev: true };
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));

vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));

const refetch = vi.fn();
const allOverrides = { data: undefined as unknown, isLoading: false, isError: true, refetch };
vi.mock('@/hooks/useProductFreshnessOverride', () => ({
  ALLOWED_FRESHNESS_THRESHOLDS: [30, 60, 90],
  useProductFreshnessOverride: () => ({ data: null, isLoading: false }),
  useUpsertFreshnessOverride: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteFreshnessOverride: () => ({ mutate: vi.fn(), isPending: false }),
  useAllFreshnessOverrides: () => allOverrides,
}));

import { PriceFreshnessThresholdEditor } from '@/components/products/PriceFreshnessThresholdEditor';
import PriceFreshnessSettings from '@/pages/admin/PriceFreshnessSettings';

function openEditor() {
  render(
    <MemoryRouter>
      <PriceFreshnessThresholdEditor productId="p-1" currentEffectiveDays={60} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: /configurar validade do preço/i }));
}

describe('entrada para /admin/validade-precos', () => {
  beforeEach(() => {
    auth.isAdmin = true;
    auth.isDev = true;
    refetch.mockReset();
  });

  it('admin vê o link para a lista de produtos customizados', () => {
    openEditor();
    const link = screen.getByRole('link', { name: /ver todos os produtos com validade customizada/i });
    expect(link.getAttribute('href')).toBe('/admin/validade-precos');
  });

  it('admin sem papel dev também vê o link (a rota é AdminRoute)', () => {
    auth.isDev = false;
    openEditor();
    expect(screen.getByRole('link', { name: /ver todos os produtos/i }).getAttribute('href')).toBe(
      '/admin/validade-precos',
    );
  });

  it('tela mostra erro e permite tentar de novo', () => {
    render(
      <MemoryRouter>
        <PriceFreshnessSettings />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert').textContent).toMatch(/não foi possível carregar/i);
    expect(screen.queryByText(/nenhum produto com validade customizada/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
