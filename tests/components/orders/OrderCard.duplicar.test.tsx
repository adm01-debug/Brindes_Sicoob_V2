/**
 * O card de pedido navega ao ser clicado. A ação de duplicar vive dentro dele,
 * então o teste cobre exatamente o que quebraria em produção: o clique no botão
 * não pode abrir o pedido de origem, e o botão não pode disparar duas vezes.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OrderCard } from '@/components/orders/OrderCard';
import type { OrderRow } from '@/hooks';

vi.mock('@/hooks', () => ({ ORDER_STATUS_LABELS: { enviado_gestor: 'Enviado ao gestor' } }));

const pedido = {
  id: 'ord-1',
  order_number: '2026-0001',
  status: 'enviado_gestor',
  total: 100,
  created_at: '2026-01-02T12:00:00Z',
} as OrderRow;

describe('OrderCard — duplicar pedido', () => {
  it('sem onDuplicate não mostra o botão', () => {
    render(<OrderCard order={pedido} />);
    expect(screen.queryByLabelText('Duplicar pedido #2026-0001')).toBeNull();
  });

  it('duplicar não abre o pedido de origem', () => {
    const onClick = vi.fn();
    const onDuplicate = vi.fn();

    render(<OrderCard order={pedido} onClick={onClick} onDuplicate={onDuplicate} />);
    fireEvent.click(screen.getByLabelText('Duplicar pedido #2026-0001'));

    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('enquanto duplica o botão fica desabilitado', () => {
    const onDuplicate = vi.fn();

    render(<OrderCard order={pedido} onDuplicate={onDuplicate} isDuplicating />);
    const botao = screen.getByLabelText('Duplicar pedido #2026-0001');

    expect(botao.hasAttribute('disabled')).toBe(true);
    fireEvent.click(botao);
    expect(onDuplicate).not.toHaveBeenCalled();
  });
});
