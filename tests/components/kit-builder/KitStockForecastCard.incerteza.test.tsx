/**
 * PLA-T065 — a previsão de fechamento do kit tem de dizer o que ainda não garante.
 * Antes do ajuste o card só mostrava a data e o buffer; a reposição que escorrega
 * aparecia como número firme.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

const useKitStockForecast = vi.fn();

vi.mock('@/hooks/useKitStockForecast', () => ({
  useKitStockForecast: (...args: unknown[]) => useKitStockForecast(...args),
}));

import { KitStockForecastCard } from '@/components/kit-builder/KitStockForecastCard';

const itens = [{ id: 'p1', name: 'Caneca', quantity: 1 }] as never;

function resposta(extra: Record<string, unknown>) {
  return {
    data: {
      idealClosingDate: '2099-01-13',
      bufferDays: 3,
      itemsAtRisk: [{ itemId: 'p1', itemName: 'Caneca', deficit: 1, nextEntryDate: '2099-01-10', nextEntryQty: 1, coveredByForecast: true }],
      ready: false,
      hasCompleteReplenishmentForecast: true,
      incertezas: [],
      ...extra,
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  };
}

describe('KitStockForecastCard — incerteza (PLA-T065)', () => {
  it('mostra a data e omite o bloco de incerteza quando não há ressalva', () => {
    useKitStockForecast.mockReturnValue(resposta({}));
    render(<KitStockForecastCard items={itens} kitQuantity={1} />);

    expect(screen.getByText(/Data ideal de fechamento/)).toBeTruthy();
    expect(screen.queryByText(/não garante/)).toBeNull();
  });

  it('lista cada incerteza declarada pelo cálculo', () => {
    useKitStockForecast.mockReturnValue(resposta({
      incertezas: ['Caneca: reposição só chega em 2099-01-10, depois da folga de 7 dias.'],
    }));
    render(<KitStockForecastCard items={itens} kitQuantity={1} />);

    expect(screen.getByText(/O que essa data ainda não garante/)).toBeTruthy();
    expect(screen.getByText(/reposição só chega em 2099-01-10/)).toBeTruthy();
  });

  it('repassa o buffer escolhido para o hook em vez de usar a constante interna', () => {
    useKitStockForecast.mockReturnValue(resposta({ bufferDays: 7, idealClosingDate: '2099-01-17' }));
    render(<KitStockForecastCard items={itens} kitQuantity={1} bufferDays={7} />);

    expect(useKitStockForecast).toHaveBeenCalledWith(itens, 1, { bufferDays: 7 });
    expect(screen.getByText(/buffer de 7 dias/)).toBeTruthy();
  });
});
