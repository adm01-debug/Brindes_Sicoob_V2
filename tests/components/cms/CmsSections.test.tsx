/**
 * As "Seções" do CMS (ADM-26) precisam aparecer no site público: o marketing
 * edita o conteúdo no admin e nada era renderizado na home. Este teste garante
 * que só seção ativa com conteúdo vira bloco na página.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/useCMS', () => ({ useCMS: vi.fn() }));

import { useCMS } from '@/hooks/useCMS';
import { CmsSections } from '@/components/cms/CmsSections';

const useCMSMock = vi.mocked(useCMS);

function envolver(children: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>,
  );
}

function secao(overrides: Record<string, unknown>) {
  return {
    id: 's1',
    name: 'Aviso',
    type: 'texto',
    content: { title: 'Frete grátis', body: 'Acima de 20 peças' },
    is_active: true,
    sort_order: 1,
    ...overrides,
  };
}

describe('CmsSections (ADM-26)', () => {
  beforeEach(() => {
    useCMSMock.mockReset();
  });

  it('renderiza o título e o corpo da seção configurada', () => {
    useCMSMock.mockReturnValue({
      banners: [],
      sections: [secao({})] as never,
      isLoading: false,
      refetch: vi.fn(),
    });

    envolver(<CmsSections />);

    expect(screen.getByTestId('cms-sections')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Frete grátis' })).toBeInTheDocument();
    expect(screen.getByText('Acima de 20 peças')).toBeInTheDocument();
  });

  it('não renderiza nada quando o CMS não tem seções', () => {
    useCMSMock.mockReturnValue({ banners: [], sections: [], isLoading: false, refetch: vi.fn() });

    envolver(<CmsSections />);

    expect(screen.queryByTestId('cms-sections')).not.toBeInTheDocument();
  });

  it('ignora seção sem conteúdo para não deixar bloco vazio na home', () => {
    useCMSMock.mockReturnValue({
      banners: [],
      sections: [secao({ id: 'vazia', content: {} })] as never,
      isLoading: false,
      refetch: vi.fn(),
    });

    envolver(<CmsSections />);

    expect(screen.queryByTestId('cms-sections')).not.toBeInTheDocument();
  });

  it('renderiza HTML livre do tipo html', () => {
    useCMSMock.mockReturnValue({
      banners: [],
      sections: [secao({ id: 'h1', type: 'html', content: { html: '<p>Campanha de dezembro</p>' } })] as never,
      isLoading: false,
      refetch: vi.fn(),
    });

    envolver(<CmsSections />);

    expect(screen.getByText('Campanha de dezembro')).toBeInTheDocument();
  });
});