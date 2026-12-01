/** FE-031: os quatro estados do gráfico de histórico de preço. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PriceHistoryChart } from '@/components/products/PriceHistoryChart';

describe('PriceHistoryChart', () => {
  it('carregando mostra esqueleto, sem declarar vazio', () => {
    render(<PriceHistoryChart data={[]} isLoading />);
    expect(screen.getByTestId('price-history-loading')).toBeInTheDocument();
    expect(screen.queryByText(/Sem histórico de preços/i)).not.toBeInTheDocument();
  });

  it('erro mostra a falha e o botão de tentar novamente', async () => {
    const onRetry = vi.fn();
    render(<PriceHistoryChart data={[]} isError onRetry={onRetry} />);
    expect(screen.getByText(/Não foi possível carregar o histórico/i)).toBeInTheDocument();
    expect(screen.queryByText(/Sem histórico de preços/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('sem pontos mostra o vazio', () => {
    render(<PriceHistoryChart data={[]} />);
    expect(screen.getByText(/Sem histórico de preços disponível/i)).toBeInTheDocument();
  });

  it('com pontos renderiza o gráfico em vez do vazio', () => {
    render(<PriceHistoryChart data={[{ date: '05/03', price: 12.5 }, { date: '06/03', price: 9 }]} />);
    expect(screen.queryByText(/Sem histórico de preços/i)).not.toBeInTheDocument();
    expect(screen.getByText('Histórico de Preços')).toBeInTheDocument();
  });
});
