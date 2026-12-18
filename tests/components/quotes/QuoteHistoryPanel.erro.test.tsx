/**
 * FE-187 / PR #187: o painel de histórico só tinha `isLoading` e "vazio", e
 * `useQuoteHistory.fetchHistory` engolia a falha (`console.error` + `[]`). Uma
 * falha de rede aparecia como "Nenhum histórico disponível", então o vendedor
 * concluía que o orçamento não tinha rastro de alteração nenhum. O componente
 * `QuoteHistoryTimeline.tsx`, apagado pelo commit bbef329e3, tinha o estado de
 * erro com `role="alert"` e "Tentar novamente"; a `main` ficou sem.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../render-helpers';
import { mockFromOnce, resetSupabaseMocks } from '../../hooks/_helpers/mock-supabase-builder';
import { QuoteHistoryPanel } from '@/components/quotes/QuoteHistoryPanel';

beforeEach(() => {
  resetSupabaseMocks();
  vi.clearAllMocks();
});

const ENTRADA = {
  id: 'h1',
  quote_id: 'q1',
  user_id: 'u1',
  action: 'created',
  description: 'Orçamento criado',
  created_at: '2026-12-01T10:00:00.000Z',
};

describe('QuoteHistoryPanel — falha de carregamento', () => {
  it('apresenta erro, e não "sem histórico", quando a consulta falha', async () => {
    mockFromOnce({ data: null, error: { message: 'boom' } });
    renderWithProviders(<QuoteHistoryPanel quoteId="q1" />);

    const alerta = await screen.findByRole('alert');
    expect(alerta.textContent).toContain('Não foi possível carregar o histórico deste orçamento.');
    expect(screen.queryByText('Nenhum histórico disponível')).toBeNull();
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeTruthy();
  });

  it('"Tentar novamente" refaz a consulta e mostra o histórico', async () => {
    const user = userEvent.setup();
    mockFromOnce({ data: null, error: { message: 'boom' } });
    renderWithProviders(<QuoteHistoryPanel quoteId="q1" />);

    await screen.findByRole('alert');
    mockFromOnce({ data: [ENTRADA], error: null });
    await user.click(screen.getByRole('button', { name: /Tentar novamente/i }));

    expect(await screen.findByText('Orçamento criado')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('mantém "sem histórico" quando a consulta devolve vazio de verdade', async () => {
    mockFromOnce({ data: [], error: null });
    renderWithProviders(<QuoteHistoryPanel quoteId="q1" />);

    expect(await screen.findByText('Nenhum histórico disponível')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('não apresenta erro quando o histórico carrega', async () => {
    mockFromOnce({ data: [ENTRADA], error: null });
    renderWithProviders(<QuoteHistoryPanel quoteId="q1" />);

    expect(await screen.findByText('Orçamento criado')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
