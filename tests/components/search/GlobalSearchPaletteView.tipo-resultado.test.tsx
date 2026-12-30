import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { GlobalSearchPaletteView } from '@/components/search/GlobalSearchPaletteView';
import type { useGlobalSearch } from '@/components/search/useGlobalSearch';

vi.mock('framer-motion', async () => {
  const atual = await vi.importActual<typeof import('framer-motion')>('framer-motion');
  const semAnimacao = new Proxy({}, { get: () => ({ __esModule: true, default: (props: { children?: unknown }) => props.children }) });
  return { ...atual, AnimatePresence: ({ children }: { children?: unknown }) => children, motion: semAnimacao };
});

vi.mock('@/lib/lazyWithRetry', () => ({ lazyWithRetry: () => () => null }));

function estadoBase() {
  const resultado = { id: 'r1', type: 'product', title: 'Caneca', subtitle: 'SKU-1', href: '/produto/r1', metadata: {} };
  return {
    open: true,
    setOpen: vi.fn(),
    query: 'caneca',
    setQuery: vi.fn(),
    results: [
      { ...resultado, id: 'p1', type: 'product', title: 'Caneca Porcelana' },
      { ...resultado, id: 'c1', type: 'client', title: 'Sicoob Central', href: '/clientes/c1' },
    ],
    groupedResults: {
      product: [{ ...resultado, id: 'p1', type: 'product', title: 'Caneca Porcelana' }],
      client: [{ ...resultado, id: 'c1', type: 'client', title: 'Sicoob Central', href: '/clientes/c1' }],
    },
    isSearching: false,
    isAIProcessing: false,
    searchIntent: null,
    popularProducts: [],
    typingSuggestions: [],
    voiceOverlayOpen: false,
    handleVoiceAction: vi.fn(),
    setVoiceOverlayOpen: vi.fn(),
    contextualSuggestions: [],
    history: [],
    quickSuggestions: [],
    routeContext: null,
    handleSelect: vi.fn(),
    handleSuggestionClick: vi.fn(),
    handleRemoveFromHistory: vi.fn(),
    handleOpenVoiceOverlay: vi.fn(),
    handleCloseVoiceOverlay: vi.fn(),
  };
}

function renderizar(estado: unknown) {
  return render(
    <MemoryRouter>
      <TooltipProvider>
        <GlobalSearchPaletteView
          search={estado as ReturnType<typeof useGlobalSearch>}
          onVisualSearchResults={vi.fn()}
        />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('escolher o tipo de resultado na busca', () => {
  it('mostra os tipos disponiveis e filtra ao escolher um', () => {
    renderizar(estadoBase());

    const tipos = screen.getByTestId('global-search-tipos');
    expect(within(tipos).getByText('Todos')).toBeTruthy();

    fireEvent.click(within(tipos).getAllByTestId('global-search-tipo')[2]);

    expect(screen.queryByText('Caneca Porcelana')).toBeNull();
    expect(screen.getByText('Sicoob Central')).toBeTruthy();
  });

  it('nao mostra o seletor quando so existe um tipo de resultado', () => {
    const estado = estadoBase();
    estado.groupedResults = { product: estado.groupedResults.product } as never;
    renderizar(estado);

    expect(screen.queryByTestId('global-search-tipos')).toBeNull();
  });
});
