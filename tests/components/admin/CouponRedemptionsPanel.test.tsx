/**
 * O historico de resgates de cupom (ADM-18) ganhou filtro por codigo e por
 * origem: com muitos resgates, achar um cupom especifico exigia rolar a lista
 * inteira. O filtro nao pode esconder o total concedido nem inventar estado
 * vazio quando a lista original tem itens.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));

import { CouponRedemptionsPanel } from '@/components/admin/CouponRedemptionsPanel';

const RESGATES = [
  { id: '1', coupon_code: 'SICOOB10', discount_amount: 10, purchase_amount: 100, source: 'cart', redeemed_at: '2026-03-10T12:00:00.000Z' },
  { id: '2', coupon_code: 'BLACK50', discount_amount: 50, purchase_amount: 500, source: 'order', redeemed_at: '2026-03-11T12:00:00.000Z' },
];

function apoiarLeitura(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue({ data: rows, error: null });
  const order = vi.fn(() => ({ limit }));
  const select = vi.fn(() => ({ order }));
  mocks.from.mockReturnValue({ select });
}

describe('CouponRedemptionsPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra todos os resgates quando o filtro esta vazio', async () => {
    apoiarLeitura(RESGATES);
    render(<CouponRedemptionsPanel />);

    expect(await screen.findByText('SICOOB10')).toBeInTheDocument();
    expect(screen.getByText('BLACK50')).toBeInTheDocument();
    expect(screen.getByText(/concedidos/)).toHaveTextContent('60,00');
  });

  it('filtra pelo codigo do cupom e recalcula o total concedido', async () => {
    apoiarLeitura(RESGATES);
    render(<CouponRedemptionsPanel />);
    await screen.findByText('SICOOB10');

    fireEvent.change(screen.getByLabelText('Filtrar resgates por cupom ou origem'), { target: { value: 'black' } });

    expect(screen.getByText('BLACK50')).toBeInTheDocument();
    expect(screen.queryByText('SICOOB10')).not.toBeInTheDocument();
    expect(screen.getByText(/concedidos/)).toHaveTextContent('50,00');
  });

  it('filtra pela origem traduzida e avisa quando nada corresponde', async () => {
    apoiarLeitura(RESGATES);
    render(<CouponRedemptionsPanel />);
    await screen.findByText('SICOOB10');

    const campo = screen.getByLabelText('Filtrar resgates por cupom ou origem');
    fireEvent.change(campo, { target: { value: 'carrinho' } });
    expect(screen.getByText('SICOOB10')).toBeInTheDocument();
    expect(screen.queryByText('BLACK50')).not.toBeInTheDocument();

    fireEvent.change(campo, { target: { value: 'inexistente' } });
    expect(screen.getByText(/Nenhum resgate corresponde/)).toBeInTheDocument();
  });
});