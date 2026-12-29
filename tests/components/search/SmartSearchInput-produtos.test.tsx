import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { SmartSearchInput } from '@/components/search/SmartSearchInput';
import { TooltipProvider } from '@/components/ui/tooltip';

const setQuery = vi.fn();

vi.mock('@/hooks/useSearch', () => ({
  useSearch: () => ({
    query: 'cane',
    setQuery,
    suggestions: [],
    quickSuggestions: [],
    history: [],
    addToHistory: vi.fn(),
    removeFromHistory: vi.fn(),
    clearHistory: vi.fn(),
    isLoaded: true,
  }),
}));

vi.mock('@/hooks/useDebounce', () => ({ useDebounce: (value: string) => value }));

// PLB-03: o componente le o vocabulario do catalogo (categorias reais) e
// chama useExternalCategoriesQuery, que exige QueryClientProvider. O teste
// exercita o produto real vindo de usePopularSearchItems, entao a fonte de
// categorias ? mockada vazia.
vi.mock('@/hooks/useExternalCategoriesQuery', () => ({
  useExternalCategoriesQuery: () => ({ data: [], isLoading: false, error: null }),
}));

vi.mock('@/hooks/search/usePopularSearchItems', () => ({
  usePopularSearchItems: () => ({
    data: [
      { id: 'p1', name: 'Caneca Porcelana 300ml', sku: 'CAN-77', category_name: null, view_count: 12 },
      { id: 'p2', name: 'Garrafa Inox', sku: 'GAR-10', category_name: null, view_count: 5 },
    ],
  }),
}));

function renderInput() {
  return render(
    <MemoryRouter>
      <TooltipProvider>
        <SmartSearchInput autoFocus />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('SmartSearchInput — produto real enquanto digita', () => {
  it('mostra o produto do catalogo que casa com o termo, com o SKU', async () => {
    renderInput();

    expect(await screen.findByText('Caneca Porcelana 300ml')).toBeTruthy();
    expect(screen.getByText('CAN-77')).toBeTruthy();
    expect(screen.queryByText('Garrafa Inox')).toBeNull();
  });

  it('ao clicar no produto, busca pelo nome real dele', async () => {
    const onSearch = vi.fn();
    render(
      <MemoryRouter>
        <TooltipProvider>
          <SmartSearchInput autoFocus onSearch={onSearch} />
        </TooltipProvider>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByText('Caneca Porcelana 300ml'));

    expect(onSearch).toHaveBeenCalledWith('Caneca Porcelana 300ml');
  });
});
