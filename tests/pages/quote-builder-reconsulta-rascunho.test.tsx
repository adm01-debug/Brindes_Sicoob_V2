/**
 * "Reconsultar agora" recarrega a tela. O rascunho local precisa sair antes, ou
 * ele é restaurado por cima do preço que o servidor acabou de revalidar.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from '../components/render-helpers';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, profile: null, roles: [], isGerentePa: false }),
}));
vi.mock('@/hooks/quotes/useQuotes', () => ({ useQuotes: () => ({ isLoading: false }) }));
vi.mock('@/hooks/useQuoteTemplates', () => ({ useQuoteTemplates: () => ({ templates: [] }) }));
vi.mock('@/hooks/useSellerDiscountLimits', () => ({
  useSellerDiscountLimits: () => ({ myLimit: null }),
}));
vi.mock('@/hooks/useDiscountApproval', () => ({ useDiscountApproval: () => ({}) }));
vi.mock('@/hooks/quote/useQuoteInitialization', async () => {
  const { useEffect } = await import('react');
  return {
    useQuoteInitialization: ({
      setters,
    }: {
      setters: {
        setCurrentStatus: (v: string) => void;
        setLoadingQuote: (v: boolean) => void;
      };
    }) => {
      useEffect(() => {
        setters.setCurrentStatus('draft');
        setters.setLoadingQuote(false);
      }, []);
    },
  };
});

// Blocos da tela que não participam do fluxo testado e consultam o banco.
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));
vi.mock('@/components/quotes/QuoteTemplateSelector', () => ({ QuoteTemplateSelector: () => null }));
vi.mock('@/components/quotes/QuoteClientSelector', () => ({ QuoteClientSelector: () => null }));
vi.mock('@/components/quotes/QuoteCampaignField', () => ({
  QuoteCampaignField: ({
    campaignId,
    onChange,
  }: {
    campaignId: string;
    onChange: (v: string) => void;
  }) => (
    <button type="button" onClick={() => onChange(campaignId ? '' : 'campanha-1')}>
      Alternar campanha
    </button>
  ),
}));
vi.mock('@/components/quotes/ReorderCatalogValidityBanner', () => ({
  ReorderCatalogValidityBanner: ({
    hasUnsavedChanges,
    onRevalidated,
  }: {
    hasUnsavedChanges: boolean;
    onRevalidated: () => void;
  }) => (
    <button type="button" disabled={hasUnsavedChanges} onClick={onRevalidated}>
      Reconsultar agora
    </button>
  ),
}));
vi.mock('@/components/quotes/QuoteBuilderSummaryColumn', () => ({
  QuoteBuilderSummaryColumn: () => null,
}));
vi.mock('@/components/quotes/SalesCoachCard', () => ({ SalesCoachCard: () => null }));
vi.mock('@/components/quotes/TagManager', () => ({ TagManager: () => null }));
vi.mock('@/components/quotes/builder/CommercialConditions', () => ({
  CommercialConditions: () => null,
}));
vi.mock('@/components/quotes/builder/ValidityPicker', () => ({ ValidityPicker: () => null }));
vi.mock('@/components/cart/BundleSuggestionCard', () => ({ BundleSuggestionCard: () => null }));

import QuoteBuilderPage from '@/pages/QuoteBuilderPage';

const rascunhos = () =>
  Object.keys(localStorage).filter((chave) => chave.startsWith('autosave_quote:'));

describe('reconsulta do catálogo numa recompra', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('apaga o rascunho local antes de recarregar a tela', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const rascunhosNoReload: number[] = [];
    vi.stubGlobal('location', {
      ...window.location,
      reload: () => rascunhosNoReload.push(rascunhos().length),
    });
    renderWithProviders(
      <Routes>
        <Route path="/orcamentos/:id/editar" element={<QuoteBuilderPage />} />
      </Routes>,
      { route: '/orcamentos/orc-9/editar' },
    );

    // Editar e desfazer: a tela volta a bater com o servidor, o rascunho fica.
    const campanha = await screen.findByRole('button', { name: 'Alternar campanha' });
    fireEvent.click(campanha);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    fireEvent.click(campanha);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(rascunhos()).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Reconsultar agora' }));

    expect(rascunhosNoReload).toEqual([0]);
  });
});
