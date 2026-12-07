/**
 * A edge function `migration-health-check` estava publicada sem chamador:
 * verificava enums, RLS e tabelas críticas e ninguém consumia. Este cartão
 * leva o resultado para a tela `/status`.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mocks.invoke } },
  supabaseUrl: 'https://exemplo.supabase.co',
  supabasePublishableKey: 'chave',
}));

import { MigrationHealthCard } from '@/components/system/MigrationHealthCard';

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MigrationHealthCard />
    </QueryClientProvider>,
  );
}

describe('MigrationHealthCard', () => {
  beforeEach(() => {
    cleanup();
    mocks.invoke.mockReset();
  });

  it('mostra OK quando a migration está aplicada', async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        migration_applied: true,
        details: { roles: ['gestor_compras', 'gerente_pa'], tables: [{ table: 'cooperativas', exists: true }], rls: [] },
      },
      error: null,
    });
    renderCard();
    await waitFor(() => expect(screen.getByTestId('migration-health-badge')).toHaveTextContent('OK'));
    expect(screen.getByText(/Enums, RLS e tabelas críticas conferidos/)).toBeInTheDocument();
    expect(screen.getByText(/gestor_compras, gerente_pa/)).toBeInTheDocument();
  });

  it('sinaliza atenção quando alguma migration não está aplicada', async () => {
    mocks.invoke.mockResolvedValue({
      data: { migration_applied: false, details: { tables: [{ table: 'pa_budgets', exists: false }] } },
      error: null,
    });
    renderCard();
    await waitFor(() => expect(screen.getByTestId('migration-health-badge')).toHaveTextContent('Atenção'));
    expect(screen.getByText(/pa_budgets \(ausente\)/)).toBeInTheDocument();
  });

  it('marca como restrito quando o perfil não é dev', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: { context: { status: 403 }, message: 'forbidden' } });
    renderCard();
    await waitFor(() => expect(screen.getByTestId('migration-health-badge')).toHaveTextContent('Restrito'));
    expect(screen.getByText(/Disponível apenas para perfil dev/)).toBeInTheDocument();
  });
});
