import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { navigate, maybeSingle } = vi.hoisted(() => ({
  navigate: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigate };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: () => ({ maybeSingle }),
          }),
        }),
      }),
    }),
  },
}));

import { ConvertedQuoteNotice } from '@/components/quotes/ConvertedQuoteNotice';

function renderNotice(status: string) {
  return render(
    <MemoryRouter>
      <ConvertedQuoteNotice quoteId="quote-1" status={status} />
    </MemoryRouter>,
  );
}

describe('ConvertedQuoteNotice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    maybeSingle.mockResolvedValue({ data: { id: 'pedido-9', order_number: 'PED-0042', created_at: '2026-12-01T10:00:00Z' } });
  });

  it('explica a trava e oferece o pedido vinculado quando o orcamento foi convertido', async () => {
    renderNotice('converted');

    expect(screen.getByTestId('converted-quote-notice')).toBeInTheDocument();
    expect(screen.getByText(/somente leitura/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Abrir pedido PED-0042/i })).toBeInTheDocument();
    });
  });

  it('nao aparece em orcamento que ainda nao virou pedido', () => {
    const { container } = renderNotice('approved');

    expect(container).toBeEmptyDOMElement();
    expect(maybeSingle).not.toHaveBeenCalled();
  });
});
