/**
 * ADM-18: o cupom passou a ser resgatado no servidor (RPC `redeem_coupon`) e o
 * desconto devolvido precisa chegar ao total do MiniCart.
 *
 * Antes desta mudanca `CouponInput` guardava o cupom apenas em `useState` local:
 * nenhum desconto aparecia no total, e o pedido era criado pelo valor cheio.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const rpc = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

vi.mock('@/hooks/cart/useCart', () => ({
  useCart: () => ({
    items: [],
    subtotal: 200,
    totalItemsCount: 1,
    removeItem: vi.fn(),
    updateQuantity: vi.fn(),
    isUpdatingQuantity: false,
    clearCart: vi.fn(),
    getOptimisticQuantity: () => 1,
  }),
}));

vi.mock('@/hooks/admin/useApprovalThreshold', () => ({
  useApprovalThreshold: () => ({
    threshold: 1000,
    needsApproval: () => false,
    isCarryOver: false,
    competenceLabel: '',
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { CouponInput } from '@/components/cart/CouponInput';

describe('CouponInput (ADM-18)', () => {
  beforeEach(() => rpc.mockReset());

  it('repassa o desconto calculado pelo servidor ao carrinho', async () => {
    rpc.mockResolvedValue({
      data: [{ redemption_id: 'x', discount_amount: 20, code: 'PCT10' }],
      error: null,
    });
    const onDiscountChange = vi.fn();

    render(
      <MemoryRouter>
        <CouponInput onDiscountChange={onDiscountChange} />
      </MemoryRouter>,
    );

    await userEvent.type(screen.getByPlaceholderText('CUPOM'), 'pct10');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(rpc).toHaveBeenCalledWith(
      'redeem_coupon',
      expect.objectContaining({ p_code: 'PCT10', p_subtotal: 200 }),
    );
    expect(onDiscountChange).toHaveBeenLastCalledWith(20);
  });

  it('nao concede desconto quando o servidor recusa o cupom', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: 'coupon_usage_limit_reached' },
    });
    const onDiscountChange = vi.fn();

    render(
      <MemoryRouter>
        <CouponInput onDiscountChange={onDiscountChange} />
      </MemoryRouter>,
    );

    await userEvent.type(screen.getByPlaceholderText('CUPOM'), 'ESGOTADO');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(onDiscountChange).toHaveBeenLastCalledWith(0);
    expect(screen.queryByText(/ESGOTADO/)).toBeNull();
  });
});