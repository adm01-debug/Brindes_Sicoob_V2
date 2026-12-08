/**
 * `quote_consolidations` era gravada pela RPC `consolidate_sicoob_quotes` e
 * nenhuma tela lia: o orçamento consolidado só desaparecia da lista de
 * pendentes. Os testes fixam os quatro estados da coluna nova — em especial
 * que falha de leitura não vira "nenhuma consolidação registrada".
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { QuoteConsolidationRow } from '@/hooks/quotes/useQuoteConsolidations';

const estado = {
  data: undefined as QuoteConsolidationRow[] | undefined,
  isLoading: false,
  isError: false,
  error: null as unknown,
};

vi.mock('@/hooks/quotes/useQuoteConsolidations', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/quotes/useQuoteConsolidations')>();
  return { ...actual, useQuoteConsolidations: () => estado };
});

const { ConsolidationHistoryColumn } =
  await import('@/components/orders/ConsolidationHistoryColumn');

const consolidacao: QuoteConsolidationRow = {
  id: 'c-1',
  status: 'consolidated',
  notes: 'Consolidação de 2 orçamentos.',
  created_at: '2026-12-02T14:30:00Z',
  consolidated_by: 'u-9',
  consolidated_by_name: 'Carla Compras',
  quotes: [
    { id: 'q-1', quote_number: 'ORC-101', status: 'approved' },
    { id: 'q-2', quote_number: 'ORC-102', status: 'approved' },
  ],
};

function montar(parcial: Partial<typeof estado>) {
  Object.assign(
    estado,
    { data: undefined, isLoading: false, isError: false, error: null },
    parcial,
  );
  return render(<ConsolidationHistoryColumn singularId="sing-1" />);
}

describe('ConsolidationHistoryColumn', () => {
  it('estado vazio diz que não há consolidação na Singular', () => {
    montar({ data: [] });
    expect(screen.getByText('Nenhuma consolidação registrada nesta Singular')).toBeTruthy();
    expect(screen.getByText('0 registros')).toBeTruthy();
  });

  it('falha de leitura não vira lista vazia', () => {
    montar({ isError: true, error: new Error('permission denied') });
    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('Não foi possível carregar as consolidações');
    expect(alerta.textContent).toContain('permission denied');
    expect(screen.queryByText('Nenhuma consolidação registrada nesta Singular')).toBeNull();
  });

  it('mostra data, status, autor, quantidade e observação', () => {
    montar({ data: [consolidacao] });
    expect(screen.getByText('02/12/2026 às 11:30')).toBeTruthy();
    expect(screen.getByText('Desdobrada em pedidos')).toBeTruthy();
    expect(screen.getByText(/2 orçamento\(s\) · Carla Compras/)).toBeTruthy();
    expect(screen.getByText(/ORC-101, ORC-102/)).toBeTruthy();
    expect(screen.getByText('Consolidação de 2 orçamentos.')).toBeTruthy();
    expect(screen.getByText('1 registros')).toBeTruthy();
  });

  it('consolidação sem data e sem status não quebra a coluna', () => {
    montar({
      data: [
        { ...consolidacao, id: 'c-2', created_at: null, status: null, notes: null, quotes: [] },
      ],
    });
    expect(screen.getByText('sem data')).toBeTruthy();
    expect(screen.getByText('sem status')).toBeTruthy();
    expect(screen.getByText(/0 orçamento\(s\)/)).toBeTruthy();
  });
});
