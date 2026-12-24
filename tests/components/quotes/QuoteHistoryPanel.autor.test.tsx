/**
 * FE-001 / triagem de apagados: `QuoteHistoryTimeline.tsx` (apagado por
 * `bbef329e3`) mostrava QUEM fez cada alteração; o `QuoteHistoryPanel` que o
 * substituiu mostrava o que mudou e quando, e nunca por quem — `user_id` vinha
 * no `select('*')` e morria no hook. Em orçamento tocado por mais de uma
 * pessoa (vendedor, gerente de PA, gestor), a linha do tempo não respondia a
 * única pergunta que a auditoria precisa.
 *
 * `quote_history.user_id` não tem FK para `profiles` (conferido no banco
 * oficial), então a resolução é em lote, como em `useQuoteComments`.
 */
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../render-helpers';
import { mockFromOnce, resetSupabaseMocks } from '../../hooks/_helpers/mock-supabase-builder';
import { QuoteHistoryPanel } from '@/components/quotes/QuoteHistoryPanel';

beforeEach(() => {
  resetSupabaseMocks();
  vi.clearAllMocks();
});

const ENTRADA_VENDEDOR = {
  id: 'h1',
  quote_id: 'q1',
  user_id: 'u-vendedor',
  action: 'created',
  description: 'Orçamento criado',
  created_at: '2026-12-01T10:00:00.000Z',
};

const ENTRADA_GERENTE = {
  id: 'h2',
  quote_id: 'q1',
  user_id: 'u-gerente',
  action: 'status_changed',
  description: 'Status alterado de "Rascunho" para "Enviado"',
  created_at: '2026-12-02T11:00:00.000Z',
};

describe('QuoteHistoryPanel — autor da alteração', () => {
  it('mostra o nome de cada autor na linha do tempo', async () => {
    mockFromOnce({ data: [ENTRADA_GERENTE, ENTRADA_VENDEDOR], error: null });
    mockFromOnce({
      data: [
        { user_id: 'u-vendedor', full_name: 'Ana Vendedora' },
        { user_id: 'u-gerente', full_name: 'Bruno Gerente' },
      ],
      error: null,
    });

    renderWithProviders(<QuoteHistoryPanel quoteId="q1" />);

    expect(await screen.findByText('Ana Vendedora')).toBeInTheDocument();
    expect(screen.getByText('Bruno Gerente')).toBeInTheDocument();
  });

  it('cai para "Usuário" quando a RLS de perfis não libera o nome', async () => {
    mockFromOnce({ data: [ENTRADA_VENDEDOR], error: null });
    mockFromOnce({ data: [], error: null });

    renderWithProviders(<QuoteHistoryPanel quoteId="q1" />);

    const autor = await screen.findByTestId('history-entry-author');
    expect(autor).toHaveTextContent('Usuário');
  });

  it('falha ao resolver o nome não vira tela de erro: o histórico continua na tela', async () => {
    mockFromOnce({ data: [ENTRADA_VENDEDOR], error: null });
    mockFromOnce({ data: null, error: { message: 'rls' } });

    renderWithProviders(<QuoteHistoryPanel quoteId="q1" />);

    expect(await screen.findByText('Orçamento criado')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('não consulta perfis quando o histórico está vazio', async () => {
    const historico = mockFromOnce({ data: [], error: null });
    const perfis = mockFromOnce({ data: [], error: null });

    renderWithProviders(<QuoteHistoryPanel quoteId="q1" />);

    expect(await screen.findByText('Nenhum histórico disponível')).toBeInTheDocument();
    expect(historico.select).toHaveBeenCalled();
    expect(perfis.select).not.toHaveBeenCalled();
  });
});
