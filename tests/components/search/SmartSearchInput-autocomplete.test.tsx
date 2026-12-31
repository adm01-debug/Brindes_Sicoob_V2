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

vi.mock('@/hooks/search/usePopularSearchItems', () => ({
  usePopularSearchItems: () => ({
    data: [
      { id: 'p1', name: 'Caneca Porcelana 300ml', sku: 'CAN-77', category_name: null, view_count: 12 },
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

describe('SmartSearchInput — autocomplete inline', () => {
  it('mostra o restante do termo sugerido como texto fantasma', async () => {
    renderInput();

    expect(await screen.findByTestId('catalog-search-completion')).toBeTruthy();
    const completion = screen.getByTestId('catalog-search-completion');
    expect(completion.textContent).toBe('ca Porcelana 300ml');
  });

  it('Tab completa o campo com o termo sugerido', async () => {
    renderInput();
    const input = screen.getByTestId('catalog-search-input');

    await screen.findByTestId('catalog-search-completion');
    fireEvent.keyDown(input, { key: 'Tab' });

    expect(setQuery).toHaveBeenCalledWith('caneca Porcelana 300ml');
  });
});
