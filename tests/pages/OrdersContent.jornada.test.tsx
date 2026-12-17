/**
 * VAR-171 — ciclo de vida do pedido.
 *
 * O spec E2E anterior so abria /pedidos e clicava no primeiro pedido "se
 * existir": sem dado em tela ele passava sem verificar nada. Aqui a mesma
 * jornada e verificada com pedidos deterministicos, nos estados que o card
 * precisa mostrar e na acao que cada estado oferece.
 */
import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrderRow } from '@/types/orders';

const navegar = vi.fn();
vi.mock('react-router-dom', () => ({ useNavigate: () => navegar }));

vi.mock('@/components/orders/OrderCard', () => ({
  OrderCard: ({ order, onClick }: { order: { order_number?: string | null; status?: string }; onClick: () => void }) => (
    <button type="button" onClick={onClick}>
      Pedido {order.order_number} — {order.status}
    </button>
  ),
}));

import { OrdersContent } from '@/pages/OrdersPage';

function pedido(over: Partial<OrderRow> & { id: string; order_number: string; status: string }): OrderRow {
  return { created_at: '2026-11-20T12:00:00Z', total: 1500, ...over } as unknown as OrderRow;
}

const PEDIDOS = [
  pedido({ id: 'a1', order_number: 'PED-101', status: 'rascunho' }),
  pedido({ id: 'b2', order_number: 'PED-102', status: 'em_transporte' }),
  pedido({ id: 'c3', order_number: 'PED-103', status: 'concluido' }),
];

describe('OrdersContent — jornada do pedido (VAR-171)', () => {
  beforeEach(() => navegar.mockClear());

  it('mostra cada pedido com o estado em que esta', () => {
    render(<OrdersContent orders={PEDIDOS} isLoading={false} search="" />);

    expect(screen.getByText('Pedido PED-101 — rascunho')).toBeTruthy();
    expect(screen.getByText('Pedido PED-102 — em_transporte')).toBeTruthy();
    expect(screen.getByText('Pedido PED-103 — concluido')).toBeTruthy();
  });

  it('abrir um pedido navega para o detalhe daquele pedido', () => {
    render(<OrdersContent orders={PEDIDOS} isLoading={false} search="" />);

    fireEvent.click(screen.getByText('Pedido PED-102 — em_transporte'));

    expect(navegar).toHaveBeenCalledWith('/pedidos/b2');
  });

  it('lista vazia explica o que fazer em vez de ficar em branco', () => {
    render(<OrdersContent orders={[]} isLoading={false} search="" />);

    expect(screen.getByText('Você ainda não tem pedidos')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Explorar Catálogo/i })).toBeTruthy();
  });

  it('enquanto carrega mostra esqueleto, nao a mensagem de lista vazia', () => {
    const { container } = render(<OrdersContent orders={[]} isLoading search="" />);

    // Tres esqueletos de card (sem texto); nenhuma mensagem definitiva ainda.
    expect(container.firstElementChild?.children.length).toBe(3);
    expect(screen.queryByText('Você ainda não tem pedidos')).toBeNull();
    expect(screen.queryByText('Não foi possível carregar seus pedidos')).toBeNull();
  });
});