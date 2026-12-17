import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } },
}));

// O hook usa success, warning (reenvio agendado) e error (falha definitiva):
// mockar so success/error derrubava a fila de reenvio com TypeError.
const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { useQuoteCrmSync } from '@/hooks/quotes/useQuoteCrmSync';
import { fetchQuoteCrmSyncEnabled, syncQuoteToCrm } from '@/services/quoteCrmSync';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function httpError(status: number, body: unknown) {
  return { message: 'Edge Function returned a non-2xx status code', context: new Response(JSON.stringify(body), { status }) };
}

type InvokeBody = { body: Record<string, unknown> };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('serviço quoteCrmSync', () => {
  it('consulta o status e invoca a edge pelo id do orçamento, sem IDs externos do navegador', async () => {
    invoke.mockResolvedValueOnce({ data: { success: true, enabled: true }, error: null });
    await expect(fetchQuoteCrmSyncEnabled()).resolves.toBe(true);
    expect(invoke).toHaveBeenCalledWith('sync-quote-bitrix', { body: { action: 'status' } });

    invoke.mockResolvedValueOnce({ data: { success: true }, error: null });
    await syncQuoteToCrm('q-1');
    expect(invoke).toHaveBeenLastCalledWith('sync-quote-bitrix', { body: { quoteId: 'q-1' } });
  });

  it('traduz a recusa da edge na mensagem pública, com código e status', async () => {
    invoke.mockResolvedValueOnce({
      data: null,
      error: httpError(409, { success: false, error: 'O cliente vinculado ao orçamento não possui ID válido no Bitrix24.', code: 'client_without_bitrix_id' }),
    });
    await expect(syncQuoteToCrm('q-1')).rejects.toMatchObject({
      message: 'O cliente vinculado ao orçamento não possui ID válido no Bitrix24.',
      code: 'client_without_bitrix_id',
      status: 409,
    });
  });

  it('sem corpo legível usa mensagem genérica; sem resposta HTTP, mensagem de rede', async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { context: new Response('<html>', { status: 502 }) } });
    await expect(syncQuoteToCrm('q-1')).rejects.toMatchObject({ status: 502, message: 'Não foi possível sincronizar este orçamento com o CRM.' });
    invoke.mockResolvedValueOnce({ data: null, error: new Error('rede') });
    await expect(syncQuoteToCrm('q-1')).rejects.toMatchObject({ message: 'Não foi possível falar com o servidor. Tente novamente.' });
  });

  it('não aceita sucesso sem success:true', async () => {
    invoke.mockResolvedValueOnce({ data: {}, error: null });
    await expect(syncQuoteToCrm('q-1')).rejects.toThrow('O CRM não confirmou a sincronização.');
  });
});

describe('useQuoteCrmSync', () => {
  it('orçamento rascunho: não consulta a edge e não mostra o botão', () => {
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'draft', onSynced: vi.fn() }), { wrapper });
    expect(result.current.canSyncCrm).toBe(false);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('integração desligada no servidor: botão oculto', async () => {
    invoke.mockResolvedValue({ data: { success: true, enabled: false }, error: null });
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'sent', onSynced: vi.fn() }), { wrapper });
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    expect(result.current.canSyncCrm).toBe(false);
  });

  it('sucesso: avisa e recarrega o orçamento', async () => {
    const onSynced = vi.fn();
    invoke.mockImplementation(async (_name: string, { body }: InvokeBody) => {
      if (body.action === 'status') return { data: { success: true, enabled: true }, error: null };
      return { data: { success: true }, error: null };
    });
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'approved', onSynced }), { wrapper });
    await waitFor(() => expect(result.current.canSyncCrm).toBe(true));

    act(() => result.current.handleSyncCrm());
    await waitFor(() => expect(onSynced).toHaveBeenCalledTimes(1));
    expect(invoke).toHaveBeenLastCalledWith('sync-quote-bitrix', { body: { quoteId: 'q-1' } });
    expect(toast.success).toHaveBeenCalledWith('Orçamento sincronizado com o CRM');
    await waitFor(() => expect(result.current.isSyncingCrm).toBe(false));
  });

  it('erro: mostra a mensagem da edge e não recarrega', async () => {
    const onSynced = vi.fn();
    invoke.mockImplementation(async (_name: string, { body }: InvokeBody) => {
      if (body.action === 'status') return { data: { success: true, enabled: true }, error: null };
      return { data: null, error: httpError(429, { success: false, error: 'Muitas tentativas para este orçamento. Aguarde um minuto e tente de novo.', code: 'rate_limited' }) };
    });
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'sent', onSynced }), { wrapper });
    await waitFor(() => expect(result.current.canSyncCrm).toBe(true));

    act(() => result.current.handleSyncCrm());
    // Primeira falha do CRM nao e definitiva: o orcamento entra na fila de
    // reenvio e o usuario e avisado por toast.warning, com o texto da edge.
    await waitFor(() => expect(toast.warning).toHaveBeenCalled());
    const [titulo, opcoes] = toast.warning.mock.calls[0] as [string, { description: string }];
    expect(titulo).toBe('CRM indisponível — reenvio agendado');
    expect(opcoes.description).toContain('Muitas tentativas para este orçamento. Aguarde um minuto e tente de novo.');
    expect(toast.error).not.toHaveBeenCalled();
    expect(onSynced).not.toHaveBeenCalled();
  });
});
