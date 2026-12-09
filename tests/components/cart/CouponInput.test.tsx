/**
 * ADM-18: o cupom e consumido no servidor pela RPC `redeem_coupon` e o desconto
 * devolvido precisa chegar ao chamador (`onApplied`). Sem esta garantia o
 * carrinho mostra "cupom aplicado" e cobra o valor cheio.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), maybeSingle: vi.fn(), eq: vi.fn(), select: vi.fn(), from: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: mocks.rpc, from: mocks.from },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { CouponInput } from '@/components/cart/CouponInput';

const CUPOM = {
  id: 'c1',
  code: 'PCT10',
  discount_type: 'percentage',
  discount_value: 10,
  is_active: true,
  usage_count: 0,
  usage_limit: 100,
  starts_at: null,
  expires_at: null,
};

function apoiarBusca(row: unknown) {
  // fetchCoupon encadeia .select().eq().eq().maybeSingle()
  mocks.maybeSingle.mockResolvedValue({ data: row, error: null });
  mocks.eq.mockReturnValue({ eq: mocks.eq, maybeSingle: mocks.maybeSingle });
  mocks.select.mockReturnValue({ eq: mocks.eq });
  mocks.from.mockReturnValue({ select: mocks.select });
}

function apoiarResgate(data: unknown, error: unknown = null) {
  mocks.rpc.mockResolvedValue({ data, error });
}

describe('CouponInput (ADM-18)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('repassa ao chamador o desconto calculado pelo servidor', async () => {
    apoiarBusca(CUPOM);
    apoiarResgate({ ok: true, code: 'PCT10', discount_amount: 20 });
    const onApplied = vi.fn();

    render(<CouponInput purchaseAmount={200} onApplied={onApplied} />);
    await userEvent.type(screen.getByPlaceholderText('CUPOM'), 'pct10');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(mocks.rpc).toHaveBeenCalledWith('redeem_coupon', expect.objectContaining({
      p_code: 'PCT10',
      p_purchase_amount: 200,
      p_source: 'cart',
    }));
    expect(onApplied).toHaveBeenCalledWith({ code: 'PCT10', discountAmount: 20 });
  });

  it('nao anuncia desconto quando o servidor recusa o resgate', async () => {
    apoiarBusca(CUPOM);
    apoiarResgate({ ok: false, error: 'limite_de_uso_atingido' });
    const onApplied = vi.fn();

    render(<CouponInput purchaseAmount={200} onApplied={onApplied} />);
    await userEvent.type(screen.getByPlaceholderText('CUPOM'), 'PCT10');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(mocks.rpc).toHaveBeenCalled();
    expect(onApplied).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /remover/i })).not.toBeInTheDocument();
  });

  it('nao chama o resgate quando o cupom nao existe', async () => {
    apoiarBusca(null);
    const onApplied = vi.fn();

    render(<CouponInput purchaseAmount={200} onApplied={onApplied} />);
    await userEvent.type(screen.getByPlaceholderText('CUPOM'), 'NAOEXISTE');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(onApplied).not.toHaveBeenCalled();
  });
});
