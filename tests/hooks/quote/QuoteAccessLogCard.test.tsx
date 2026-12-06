import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const estado = {
  entries: [] as Array<Record<string, unknown>>,
  isLoading: false,
  error: null as string | null,
};

vi.mock('@/hooks/useQuoteAccessLog', () => ({
  useQuoteAccessLog: () => ({ ...estado, reload: vi.fn() }),
}));

const { QuoteAccessLogCard } = await import('@/components/quotes/QuoteAccessLogCard');

function montar(parcial: Partial<typeof estado>) {
  Object.assign(estado, { entries: [], isLoading: false, error: null }, parcial);
  return render(<QuoteAccessLogCard quoteId="q-1" />);
}

describe('QuoteAccessLogCard', () => {
  it('mostra o estado vazio explicando o que aparece ali', async () => {
    montar({});
    await waitFor(() => expect(screen.getByText(/Nenhum acesso registrado ainda/i)).toBeTruthy());
  });

  it('mostra a mensagem de erro quando a leitura falha', async () => {
    montar({ error: 'RLS bloqueou' });
    await waitFor(() => expect(screen.getByText(/RLS bloqueou/)).toBeTruthy());
  });

  it('lista cada acesso com rótulo em português, autor, data e origem', async () => {
    montar({
      entries: [
        {
          id: 'a1',
          action: 'pdf_downloaded',
          created_at: '2026-12-01T13:05:00Z',
          ip_address: '200.1.2.3',
          user_agent: 'Chrome/140',
          metadata: null,
          user_id: 'u-1',
          user_name: 'Ana Vendas',
        },
        {
          id: 'a2',
          action: 'approval_link_shared',
          created_at: '2026-12-01T12:00:00Z',
          ip_address: null,
          user_agent: null,
          metadata: null,
          user_id: null,
          user_name: 'Usuário',
        },
      ],
    });

    await waitFor(() => expect(screen.getByText('PDF baixado')).toBeTruthy());
    expect(screen.getByText('Link de aprovação compartilhado')).toBeTruthy();
    expect(screen.getByText(/Ana Vendas/)).toBeTruthy();
    expect(screen.getByText(/200\.1\.2\.3/)).toBeTruthy();
  });
});
