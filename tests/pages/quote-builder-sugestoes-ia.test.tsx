/**
 * "Sugerir" num orçamento novo: o botão já nasce ativo (carrega o catálogo ao
 * abrir o diálogo) e clicar numa sugestão abre o fluxo de adicionar o produto.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../components/render-helpers';

// E408: paleta neutra neste arquivo; a regra é testada em tests/hooks/sicoob.
vi.mock('@/lib/external-db/color-cadastro', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/external-db/color-cadastro')>()),
  fetchCadastroDeCores: async () => new Map(),
  fetchProdutosForaDaPaleta: async () => new Set<string>(),
  somenteNaPaleta: async <T,>(itens: T[]) => itens,
}));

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
vi.mock('@/hooks/quote/useQuoteInitialization', () => ({ useQuoteInitialization: vi.fn() }));
vi.mock('@/lib/external-db', () => ({
  fetchPromobrindProducts: vi.fn(async () => [
    { id: 'p1', name: 'Caneta Recomprada', sku: 'CAN-1', sale_price: 5 },
  ]),
  getProductImageUrl: () => null,
}));
vi.mock('@/hooks/useProducts', () => ({ findKnownHex: () => null }));
vi.mock('@/hooks/useExternalVariantStock', () => ({
  useExternalVariantStock: () => ({
    data: [{ id: 'v1', color_name: 'Azul', stock_quantity: 10 }],
    isLoading: false,
  }),
}));
vi.mock('@/hooks/useAIRecommendations', () => ({
  useAIRecommendations: () => ({
    data: { recommendations: [], insights: '' },
    recommendations: [{ productId: 'p1', score: 0.9, reason: 'Boa aderência' }],
    insights: '',
    isLoading: false,
    error: null,
    fetchRecommendations: vi.fn(),
    reset: vi.fn(),
  }),
}));

// Blocos da tela que não participam do fluxo testado e consultam o banco.
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));
vi.mock('@/components/quotes/QuoteTemplateSelector', () => ({ QuoteTemplateSelector: () => null }));
vi.mock('@/components/quotes/QuoteClientSelector', () => ({ QuoteClientSelector: () => null }));
vi.mock('@/components/quotes/QuoteCampaignField', () => ({ QuoteCampaignField: () => null }));
vi.mock('@/components/quotes/QuoteAutoSave', () => ({
  QuoteAutoSave: () => null,
  limparRascunhoDoOrcamento: vi.fn(),
}));
vi.mock('@/components/quotes/QuoteBuilderSummaryColumn', () => ({
  QuoteBuilderSummaryColumn: () => null,
}));
vi.mock('@/components/quotes/ReorderCatalogValidityBanner', () => ({
  ReorderCatalogValidityBanner: () => null,
}));
vi.mock('@/components/quotes/SalesCoachCard', () => ({ SalesCoachCard: () => null }));
vi.mock('@/components/quotes/TagManager', () => ({ TagManager: () => null }));
vi.mock('@/components/quotes/builder/CommercialConditions', () => ({
  CommercialConditions: () => null,
}));
vi.mock('@/components/quotes/builder/ValidityPicker', () => ({ ValidityPicker: () => null }));
vi.mock('@/components/cart/BundleSuggestionCard', () => ({ BundleSuggestionCard: () => null }));

import QuoteBuilderPage from '@/pages/QuoteBuilderPage';

describe('sugestões de IA no orçamento novo', () => {
  it('permite sugerir sem abrir a busca antes e leva a sugestão ao seletor de cor', async () => {
    renderWithProviders(<QuoteBuilderPage />);

    const sugerir = screen.getByRole('button', { name: /Sugerir/ });
    expect(sugerir).toBeEnabled();
    fireEvent.click(sugerir);

    fireEvent.change(await screen.findByLabelText('Nome do cliente'), {
      target: { value: 'Sicoob' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Ver produto Caneta Recomprada' }));

    expect(await screen.findByText('Selecionar Cor')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Azul/ }));
    expect(await screen.findByText('1 item(ns) adicionado(s)')).toBeInTheDocument();
  });
});
