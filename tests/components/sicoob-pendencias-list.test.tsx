import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ load: vi.fn() }));

vi.mock('@/services/sicoob/pendenciasService', () => ({ loadGestorPendencias: mocks.load }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

import { PendenciasList } from '@/components/sicoob/PendenciasList';

const empty = { approvals: 0, limitRequests: 0, artworks: 0, incidentsTotal: 0, incidents: [] };

function show(cooperativeId: string | null = 'coop-1') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PendenciasList cooperativeId={cooperativeId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('pendências do gestor', () => {
  beforeEach(() => {
    mocks.load.mockReset();
  });

  it('aponta cada pendência para a tela que resolve', async () => {
    mocks.load.mockResolvedValue({
      approvals: 2,
      limitRequests: 1,
      artworks: 1,
      incidentsTotal: 3,
      incidents: [{ id: 'i1', order_id: 'o1', protocol: 'OC-1' }],
    });
    show();

    const approvals = await screen.findByRole('link', { name: /2 pedidos aguardando aprovação/ });
    expect(approvals).toHaveAttribute('href', '/gestor/aprovacoes');
    expect(screen.getByRole('link', { name: /1 arte a decidir/ })).toHaveAttribute(
      'href',
      '/gestor/marketing/artes',
    );
    expect(screen.getByRole('link', { name: /OC-1/ })).toHaveAttribute(
      'href',
      '/sicoob/pedidos/o1',
    );
    expect(screen.getByText(/Mais 2 ocorrências em aberto/)).toBeInTheDocument();
  });

  it('diz quando não há nada a fazer', async () => {
    mocks.load.mockResolvedValue(empty);
    show();
    expect(await screen.findByText('Nada esperando a sua ação.')).toBeInTheDocument();
  });

  it('mostra erro em vez de zerar quando a consulta falha', async () => {
    mocks.load.mockRejectedValue(new Error('x'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
  });

  it('não consulta sem cooperativa', () => {
    show(null);
    expect(mocks.load).not.toHaveBeenCalled();
  });
});
