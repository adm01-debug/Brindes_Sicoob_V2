/**
 * A vitrine da home só pode mostrar case ativo, e nunca deixar um bloco vazio
 * (ou um erro de leitura) aparecendo como seção na página inicial.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  eq: vi.fn(),
  order: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));

import { PortfolioShowcase } from '@/components/cms/PortfolioShowcase';

const CASE = {
  id: 'case-1',
  title: 'Kit de boas-vindas',
  description: 'Mochila, caneca e caderno',
  image_url: 'https://exemplo.test/kit.jpg',
  client_name: 'Sicoob Credicomin',
  category: 'Kits',
  link_url: 'https://exemplo.test/case',
  sort_order: 1,
};

function respostaDoBanco(resultado: { data: unknown; error: unknown }) {
  mocks.limit.mockResolvedValue(resultado);
  mocks.order.mockReturnValue({ limit: mocks.limit });
  mocks.eq.mockReturnValue({ order: mocks.order });
  mocks.select.mockReturnValue({ eq: mocks.eq });
  mocks.from.mockReturnValue({ select: mocks.select });
}

function Envoltorio({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('PortfolioShowcase', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra os cases ativos retornados pelo banco', async () => {
    respostaDoBanco({ data: [CASE], error: null });
    render(<PortfolioShowcase />, { wrapper: Envoltorio });

    expect(await screen.findByText('Cases entregues')).toBeInTheDocument();
    expect(screen.getByText('Kit de boas-vindas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver case/i })).toHaveAttribute(
      'href',
      'https://exemplo.test/case',
    );
  });

  it('filtra apenas is_active = true, que é o que a RLS libera sem login', async () => {
    respostaDoBanco({ data: [CASE], error: null });
    render(<PortfolioShowcase />, { wrapper: Envoltorio });

    await screen.findByText('Cases entregues');
    expect(mocks.from).toHaveBeenCalledWith('portfolio_items');
    expect(mocks.eq).toHaveBeenCalledWith('is_active', true);
  });

  it('sem case ativo não renderiza seção alguma na home', async () => {
    respostaDoBanco({ data: [], error: null });
    const { container } = render(<PortfolioShowcase />, { wrapper: Envoltorio });

    await waitFor(() => expect(container.querySelector('section')).toBeNull());
    expect(screen.queryByText('Cases entregues')).not.toBeInTheDocument();
  });

  it('erro de leitura não vira seção quebrada na home', async () => {
    respostaDoBanco({ data: null, error: { message: 'timeout', code: '57014' } });
    render(<PortfolioShowcase />, { wrapper: Envoltorio });

    await waitFor(() => expect(screen.queryByText('Cases entregues')).not.toBeInTheDocument());
  });
});
