import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OrderTrackingTimeline } from '@/components/orders/OrderTrackingTimeline';

describe('OrderTrackingTimeline', () => {
  it('mostra as etapas do fluxo real do pedido na ordem canonica', () => {
    render(<OrderTrackingTimeline orderId="pedido-1" status="em_producao" />);

    const labels = [
      'Rascunho',
      'Enviado ao Gestor',
      'Aprovado pela Singular',
      'Enviado ao Vendedor',
      'Em Produção',
      'Em Separação',
      'Em Transporte',
      'Entregue',
      'Concluído',
    ];

    for (const label of labels) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('nao usa mais os rotulos legados do mapa antigo', () => {
    render(<OrderTrackingTimeline orderId="pedido-1" status="em_transporte" />);

    expect(screen.queryByText('Pedido Confirmado')).not.toBeInTheDocument();
    expect(screen.queryByText('Enviado / Em Transporte')).not.toBeInTheDocument();
  });

  it('nao trata cancelamento como etapa da trilha', () => {
    render(<OrderTrackingTimeline orderId="pedido-1" status="cancelado" />);

    expect(screen.getByText('Status de Rastreamento')).toBeInTheDocument();
    expect(screen.queryByText('Cancelado')).not.toBeInTheDocument();
  });
});
