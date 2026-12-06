/**
 * `sicoob_delivery_receipt_events` recebia um evento imutável por lançamento e
 * nenhuma tela lia. Os testes fixam os quatro estados do histórico: carregando,
 * falha (que não pode virar "nenhum recebimento"), vazio e com evento.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DeliveryReceiptEvent } from '@/hooks/sicoob/useDeliveryReceiptEvents';

const estado = {
  data: undefined as DeliveryReceiptEvent[] | undefined,
  isLoading: false,
  isError: false,
  error: null as unknown,
};

vi.mock('@/hooks/sicoob/useDeliveryReceiptEvents', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/sicoob/useDeliveryReceiptEvents')>();
  return { ...actual, useDeliveryReceiptEvents: () => estado };
});

const { DeliveryReceiptHistoryDialog } =
  await import('@/components/sicoob/DeliveryReceiptHistoryDialog');

const evento: DeliveryReceiptEvent = {
  id: 'ev-1',
  received_quantity: 8,
  damaged_quantity: 2,
  missing_quantity: 1,
  notes: 'Duas canetas com a tampa quebrada',
  received_at: '2026-12-01T13:00:00Z',
  received_by: 'u-1',
  received_by_name: 'Ana do PA 42',
};

function montar(parcial: Partial<typeof estado>) {
  Object.assign(
    estado,
    { data: undefined, isLoading: false, isError: false, error: null },
    parcial,
  );
  return render(
    <DeliveryReceiptHistoryDialog
      allocationId="aloc-1"
      itemName="Caneta Sicoob"
      onClose={() => undefined}
    />,
  );
}

describe('DeliveryReceiptHistoryDialog', () => {
  it('mostra o item no cabeçalho do histórico', () => {
    montar({ data: [] });
    expect(screen.getByText(/Caneta Sicoob/)).toBeTruthy();
  });

  it('avisa que está carregando', () => {
    montar({ isLoading: true });
    expect(screen.getByText(/Carregando recebimentos/)).toBeTruthy();
    expect(screen.queryByText('Nenhum recebimento registrado para este item')).toBeNull();
  });

  it('falha de leitura não vira "nenhum recebimento"', () => {
    montar({ isError: true, error: new Error('RLS bloqueou') });
    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('Não foi possível carregar o histórico');
    expect(alerta.textContent).toContain('RLS bloqueou');
    expect(screen.queryByText('Nenhum recebimento registrado para este item')).toBeNull();
  });

  it('estado vazio diz que não há recebimento registrado', () => {
    montar({ data: [] });
    expect(screen.getByText('Nenhum recebimento registrado para este item')).toBeTruthy();
  });

  it('mostra quem recebeu, as quantidades e a observação da divergência', () => {
    montar({ data: [evento] });
    expect(screen.getByText('Ana do PA 42')).toBeTruthy();
    expect(screen.getByText(/8 recebida\(s\)/)).toBeTruthy();
    expect(screen.getByText(/2 avariada\(s\)/)).toBeTruthy();
    expect(screen.getByText(/Duas canetas com a tampa quebrada/)).toBeTruthy();
  });
});
