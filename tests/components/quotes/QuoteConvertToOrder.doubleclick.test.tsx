import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { convertQuote } = vi.hoisted(() => ({ convertQuote: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/OrganizationContext', () => ({
  useOrganization: () => ({ currentOrg: { id: 'org-1' } }),
}));

vi.mock('@/hooks/useTransactionalEmail', () => ({ sendTransactionalEmail: vi.fn() }));
vi.mock('@/hooks/orders/useOrders', () => ({
  useConvertQuoteToOrder: () => ({ mutate: convertQuote, isPending: false }),
}));

import { QuoteConvertToOrder } from '@/components/quotes/QuoteConvertToOrder';

function renderizar() {
  return render(
    <QuoteConvertToOrder quoteId="quote-1" status="approved" open onOpenChange={() => {}} />,
  );
}

describe('QuoteConvertToOrder — dupla submissão (QA-13 / P0 checkout)', () => {
  beforeEach(() => {
    convertQuote.mockClear();
  });

  it('dois cliques no confirmar disparam só uma conversão', () => {
    renderizar();
    const confirmar = screen.getByTestId('quote-convert-confirm');

    // Dois cliques no mesmo tick, antes de qualquer re-render: é o caso que o
    // `disabled` baseado em `isPending` não barra.
    fireEvent.click(confirmar);
    fireEvent.click(confirmar);

    expect(convertQuote).toHaveBeenCalledTimes(1);
  });

  it('um clique continua convertendo normalmente', () => {
    renderizar();
    fireEvent.click(screen.getByTestId('quote-convert-confirm'));
    expect(convertQuote).toHaveBeenCalledTimes(1);
  });

  it('não oferece o botão quando o orçamento não está aprovado', () => {
    const { container } = render(
      <QuoteConvertToOrder quoteId="quote-1" status="draft" open onOpenChange={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
