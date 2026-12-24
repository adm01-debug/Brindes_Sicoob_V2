/**
 * Recuperado da triagem dos arquivos criados por PRs fechadas sem merge
 * (`tests/pages/useQuoteViewData.loading.test.tsx`, PR #119, P1).
 *
 * `isLoadingQuote` nasce ligado e `QuoteViewPage.tsx:194` devolve o esqueleto
 * enquanto ele estiver ligado. Duas saidas do `loadQuote` nao o desligavam:
 *
 * 1. `if (!id) return` — rota sem identificador ficava em esqueleto para
 *    sempre, e a tela "Orçamento não encontrado" (`:195`) nunca era alcançada.
 * 2. `await fetchQuote(id)` sem try/catch — `fetchQuote` é `QuoteService.getById`
 *    cru (`src/hooks/quotes/useQuotes.ts:79`), então a falha subia como rejeição
 *    não tratada e o `setIsLoadingQuote(false)` nunca rodava.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const fetchQuote = vi.fn();

vi.mock('@/hooks/quotes/useQuotes', () => ({
  useQuotes: () => ({ fetchQuote, logQuoteHistory: vi.fn(), reorderQuote: vi.fn() }),
}));
vi.mock('@/hooks/useQuoteApproval', () => ({
  useQuoteApproval: () => ({ generateApprovalLink: vi.fn(), copyToClipboard: vi.fn() }),
}));
vi.mock('@/hooks/quotes/useQuoteCrmSync', () => ({
  useQuoteCrmSync: () => ({ isSyncing: false, syncNow: vi.fn() }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'v@x.com' }, profile: { full_name: 'Vendedor' } }),
}));
vi.mock('@/lib/crm-db', () => ({
  fetchQuoteDirectoryCompanies: vi.fn().mockResolvedValue([]),
  selectCrmById: vi.fn().mockResolvedValue(null),
}));
vi.mock('@/hooks/useQuoteAccessLog', () => ({ registrarAcessoOrcamento: vi.fn() }));

const { useQuoteViewData } = await import('@/pages/quote-view/useQuoteViewData');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useQuoteViewData — fim do carregamento', () => {
  it('desliga o carregamento quando a rota não tem identificador', async () => {
    const { result } = renderHook(() => useQuoteViewData(undefined));

    await waitFor(() => expect(result.current.isLoadingQuote).toBe(false));
    expect(result.current.quote).toBeNull();
    expect(fetchQuote).not.toHaveBeenCalled();
  });

  it('desliga o carregamento quando a consulta do orçamento falha', async () => {
    fetchQuote.mockRejectedValueOnce(new Error('rede caiu'));
    const { result } = renderHook(() => useQuoteViewData('q1'));

    await waitFor(() => expect(result.current.isLoadingQuote).toBe(false));
    expect(result.current.quote).toBeNull();
  });

  it('desliga o carregamento e entrega o orçamento no caminho feliz', async () => {
    fetchQuote.mockResolvedValueOnce({ id: 'q1', quote_number: 'ORC-1', status: 'sent' });
    const { result } = renderHook(() => useQuoteViewData('q1'));

    await waitFor(() => expect(result.current.isLoadingQuote).toBe(false));
    expect(result.current.quote?.id).toBe('q1');
  });

  it('entrega o orçamento mesmo quando o orçamento não existe (consulta devolve nulo)', async () => {
    fetchQuote.mockResolvedValueOnce(null);
    const { result } = renderHook(() => useQuoteViewData('q-inexistente'));

    await waitFor(() => expect(result.current.isLoadingQuote).toBe(false));
    expect(result.current.quote).toBeNull();
  });
});
