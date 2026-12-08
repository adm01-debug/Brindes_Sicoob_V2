/**
 * FE-051 / ADM-18: cupom aplicado no carrinho precisa chegar ao orçamento como desconto,
 * senão o vendedor vê o desconto no carrinho e o orçamento sai com o valor cheio.
 */
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/external-db', () => ({ fetchPromobrindProductById: vi.fn() }));
vi.mock('@/utils/product-mapper', () => ({
  mapPromobrindToProduct: (product: unknown) => product,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useQuoteInitialization } from '@/hooks/quote/useQuoteInitialization';

function buildSetters() {
  return {
    setClientId: vi.fn(),
    setContactId: vi.fn(),
    setValidUntil: vi.fn(),
    setNotes: vi.fn(),
    setInternalNotes: vi.fn(),
    setQuoteNumber: vi.fn(),
    setCurrentStatus: vi.fn(),
    setIsLatestVersion: vi.fn(),
    setExpectedRowVersion: vi.fn(),
    setContactInfo: vi.fn(),
    setCompanyInfo: vi.fn(),
    setDiscountType: vi.fn(),
    setDiscountValue: vi.fn(),
    setNegotiationMarkup: vi.fn(),
    setPaymentTerms: vi.fn(),
    setShippingType: vi.fn(),
    setShippingCost: vi.fn(),
    setDeliveryMode: vi.fn(),
    setDeliveryDate: vi.fn(),
    setDeliveryTime: vi.fn(),
    setItems: vi.fn(),
    setTags: vi.fn(),
    setLoadingQuote: vi.fn(),
    setActiveItemIndex: vi.fn(),
    setExpandedItems: vi.fn(),
  };
}

const cartState = (extra: Record<string, unknown>) => ({
  fromCart: true,
  companyId: 'cliente-1',
  items: [
    {
      product_id: 'produto-1',
      product_name: 'Caneca',
      product_sku: 'SKU-1',
      unit_price: 10,
      quantity: 2,
    },
  ],
  ...extra,
});

describe('useQuoteInitialization com cupom do carrinho', () => {
  it('aplica o desconto do cupom no orçamento', async () => {
    const setters = buildSetters();
    renderHook(() =>
      useQuoteInitialization({
        isEditMode: false,
        fetchQuote: async () => null,
        locationState: cartState({ couponCode: 'PROMO10', discountAmount: 12.5 }),
        searchParams: new URLSearchParams(''),
        setters,
      }),
    );

    await waitFor(() => expect(setters.setItems).toHaveBeenCalledTimes(1));
    expect(setters.setDiscountType).toHaveBeenCalledWith('amount');
    expect(setters.setDiscountValue).toHaveBeenCalledWith(12.5);
  });

  it('não mexe no desconto quando o carrinho não trouxe cupom', async () => {
    const setters = buildSetters();
    renderHook(() =>
      useQuoteInitialization({
        isEditMode: false,
        fetchQuote: async () => null,
        locationState: cartState({ discountAmount: 0 }),
        searchParams: new URLSearchParams(''),
        setters,
      }),
    );

    await waitFor(() => expect(setters.setItems).toHaveBeenCalledTimes(1));
    expect(setters.setDiscountType).not.toHaveBeenCalled();
    expect(setters.setDiscountValue).not.toHaveBeenCalled();
  });
});
