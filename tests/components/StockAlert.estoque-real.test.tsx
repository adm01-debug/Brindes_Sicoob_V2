import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StockAlert } from '@/components/simulator/StockAlert';

const produto = (stock?: number | null) => ({ id: 'p1', stock });

describe('StockAlert usa o estoque real do catalogo', () => {
  it('nao inventa estoque: sem stock_quantity nao exibe alerta', () => {
    const { container } = render(<StockAlert product={produto(null)} quantity={10} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('alerta quando a quantidade pedida passa do estoque disponivel', () => {
    render(<StockAlert product={produto(50)} quantity={120} />);
    expect(screen.getByText('Estoque insuficiente')).toBeInTheDocument();
    expect(screen.getByText(/Considere reduzir a quantidade/)).toBeInTheDocument();
  });

  it('estoque zerado e tratado como produto sem estoque', () => {
    render(<StockAlert product={produto(0)} quantity={10} />);
    expect(screen.getByText('Produto sem estoque')).toBeInTheDocument();
  });
});