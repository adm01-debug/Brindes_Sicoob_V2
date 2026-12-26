/**
 * O editor não pode nascer "alterado": a foto de referência e a comparação do
 * guarda de saída precisam olhar os mesmos campos.
 */
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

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

import { useQuoteBuilderState } from '@/hooks/useQuoteBuilderState';

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('alterações não salvas no editor de orçamento', () => {
  it('não acusa alteração num orçamento recém-aberto, e acusa ao mexer nos impostos', () => {
    const { result } = renderHook(() => useQuoteBuilderState(), { wrapper });

    expect(result.current.hasUnsavedData).toBe(false);

    act(() => result.current.setTaxesIncluded('ICMS'));
    expect(result.current.hasUnsavedData).toBe(true);

    act(() => result.current.setTaxesIncluded(''));
    expect(result.current.hasUnsavedData).toBe(false);
  });

  it('acusa a troca de campanha', () => {
    const { result } = renderHook(() => useQuoteBuilderState(), { wrapper });

    act(() => result.current.setCampaignId('campanha-1'));
    expect(result.current.hasUnsavedData).toBe(true);
  });

  it('não afirma que um orçamento ainda não gravado está no servidor', () => {
    const { result } = renderHook(() => useQuoteBuilderState(), { wrapper });

    expect(result.current.salvoNoServidor).toBe(false);
  });
});
