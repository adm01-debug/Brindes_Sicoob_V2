import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const rpc = vi.hoisted(() => vi.fn());
const maybeSingle = vi.hoisted(() => vi.fn());
const from = vi.hoisted(() => vi.fn(() => ({
  select: () => ({ eq: () => ({ maybeSingle }) }),
})));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args), from: (...args: unknown[]) => from(...args) },
}));

// O hook usa success, warning (reenvio agendado) e error (falha definitiva):
// mockar so success/error derrubava a fila de reenvio com TypeError.
const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { useQuoteCrmSync } from '@/hooks/quotes/useQuoteCrmSync';
import { isQuoteEligibleForCrmSync, syncQuoteToCrm } from '@/services/quoteCrmSync';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function rpcError(code: string, message: string) {
  return { code, message, details: null, hint: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.removeItem('sicoob:quote-crm-sync-queue');
  maybeSingle.mockResolvedValue({ data: null, error: null });
});

describe('serviço quoteCrmSync', () => {
  it('chama a RPC sync_quote_to_crm pelo id do orçamento, sem IDs externos do navegador', async () => {
    rpc.mockResolvedValueOnce({ data: { deal_id: 'deal-1', created: true }, error: null });
    await expect(syncQuoteToCrm('q-1')).resolves.toEqual({ deal_id: 'deal-1', created: true });
    expect(rpc).toHaveBeenCalledWith('sync_quote_to_crm', { p_quote_id: 'q-1' });
  });

  it('reexecução do mesmo orçamento devolve created=false (negócio é único)', async () => {
    rpc.mockResolvedValueOnce({ data: { deal_id: 'deal-1', created: false }, error: null });
    await expect(syncQuoteToCrm('q-1')).resolves.toEqual({ deal_id: 'deal-1', created: false });
  });

  it('traduz a recusa da RPC na mensagem que o vendedor vê, com o código', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: rpcError('42501', 'permission denied for function sync_quote_to_crm') });
    await expect(syncQuoteToCrm('q-1')).rejects.toMatchObject({
      message: 'Faça login novamente para sincronizar o orçamento com o CRM.',
      code: '42501',
      name: 'QuoteCrmSyncError',
    });
  });

  it.each([
    ['P0002', 'Orçamento não encontrado.'],
    ['P0001', 'Sincronize apenas orçamentos enviados ou aprovados.'],
    ['22023', 'Sincronize apenas orçamentos enviados ou aprovados.'],
  ])('sem mensagem legível (%s) usa a tradução do código', async (code, message) => {
    rpc.mockResolvedValueOnce({ data: null, error: rpcError(code, '   ') });
    await expect(syncQuoteToCrm('q-1')).rejects.toMatchObject({ message, code });
  });

  it('mostra a mensagem do banco quando ela existe', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: rpcError('P0001', 'Orçamento recusado pelo cliente não entra no CRM.') });
    await expect(syncQuoteToCrm('q-1')).rejects.toMatchObject({ message: 'Orçamento recusado pelo cliente não entra no CRM.' });
  });

  it('código desconhecido sem mensagem cai na mensagem genérica', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: rpcError('XX000', '') });
    await expect(syncQuoteToCrm('q-1')).rejects.toMatchObject({ message: 'Não foi possível sincronizar este orçamento com o CRM.' });
  });

  it('não aceita resultado sem deal_id', async () => {
    rpc.mockResolvedValueOnce({ data: {}, error: null });
    await expect(syncQuoteToCrm('q-1')).rejects.toThrow('O CRM não confirmou a sincronização.');
  });

  it('elegibilidade espelha os status aceitos pela RPC', () => {
    for (const status of ['sent', 'viewed', 'approved', 'approved_singular']) expect(isQuoteEligibleForCrmSync(status)).toBe(true);
    for (const status of ['draft', 'rejected', 'expired', null, undefined]) expect(isQuoteEligibleForCrmSync(status)).toBe(false);
  });
});

describe('useQuoteCrmSync', () => {
  it('orçamento rascunho: não mostra o botão nem chama a RPC', () => {
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'draft', onSynced: vi.fn() }), { wrapper });
    expect(result.current.canSyncCrm).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('sem id do orçamento: botão oculto', () => {
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: undefined, status: 'sent', onSynced: vi.fn() }), { wrapper });
    expect(result.current.canSyncCrm).toBe(false);
  });

  it('sucesso ao criar: avisa, recarrega o orçamento e invalida a lista de negócios', async () => {
    rpc.mockResolvedValue({ data: { deal_id: 'deal-1', created: true }, error: null });
    const onSynced = vi.fn();
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'approved', onSynced }), { wrapper: localWrapper });
    await waitFor(() => expect(result.current.canSyncCrm).toBe(true));

    act(() => result.current.handleSyncCrm());
    await waitFor(() => expect(onSynced).toHaveBeenCalledTimes(1));
    expect(rpc).toHaveBeenCalledWith('sync_quote_to_crm', { p_quote_id: 'q-1' });
    expect(toast.success).toHaveBeenCalledWith('Orçamento enviado ao CRM');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['crm-deals'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['quote-crm-deal', 'q-1'] });
    await waitFor(() => expect(result.current.isSyncingCrm).toBe(false));
  });

  it('CRM nativo ainda não aplicado no banco: botão não aparece e a RPC não é chamada', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: rpcError('PGRST205', "Could not find the table 'public.crm_deals' in the schema cache") });
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'approved', onSynced: vi.fn() }), { wrapper });
    await waitFor(() => expect(from).toHaveBeenCalledWith('crm_deals'));
    expect(result.current.canSyncCrm).toBe(false);
    expect(result.current.crmDealId).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('negócio já vinculado ao orçamento aparece como crmDealId', async () => {
    maybeSingle.mockResolvedValueOnce({ data: { id: 'deal-9' }, error: null });
    const onSynced = vi.fn();
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'sent', onSynced }), { wrapper });
    await waitFor(() => expect(result.current.crmDealId).toBe('deal-9'));
    expect(result.current.canSyncCrm).toBe(true);
  });

  it('sucesso ao atualizar: avisa que o negócio foi atualizado', async () => {
    rpc.mockResolvedValue({ data: { deal_id: 'deal-1', created: false }, error: null });
    const onSynced = vi.fn();
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'sent', onSynced }), { wrapper });
    act(() => result.current.handleSyncCrm());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Negócio do CRM atualizado'));
    expect(onSynced).toHaveBeenCalledTimes(1);
  });

  it('erro: agenda reenvio automático com aviso (não é falha definitiva) e não recarrega', async () => {
    rpc.mockResolvedValue({ data: null, error: rpcError('42501', 'permission denied for function sync_quote_to_crm') });
    const onSynced = vi.fn();
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'sent', onSynced }), { wrapper });
    act(() => result.current.handleSyncCrm());
    await waitFor(() => expect(toast.warning).toHaveBeenCalled());
    const [titulo, opcoes] = toast.warning.mock.calls[0] as [string, { description: string }];
    expect(titulo).toBe('CRM indisponível — reenvio agendado');
    expect(opcoes.description).toContain('Faça login novamente para sincronizar o orçamento com o CRM.');
    expect(toast.error).not.toHaveBeenCalled();
    expect(onSynced).not.toHaveBeenCalled();
    expect(JSON.parse(window.localStorage.getItem('sicoob:quote-crm-sync-queue') ?? '[]')).toEqual([
      expect.objectContaining({ quoteId: 'q-1', attempts: 1 }),
    ]);
  });

  it('falha definitiva (teto de tentativas): sai da fila e pede reenvio manual', async () => {
    rpc.mockResolvedValue({ data: null, error: rpcError('XX000', 'crm fora do ar') });
    window.localStorage.setItem(
      'sicoob:quote-crm-sync-queue',
      JSON.stringify([{ quoteId: 'q-1', attempts: 4, lastAttemptAt: Date.now() - 3_600_000 }]),
    );
    const onSynced = vi.fn();
    const { result } = renderHook(() => useQuoteCrmSync({ quoteId: 'q-1', status: 'sent', onSynced }), { wrapper });
    act(() => result.current.handleSyncCrm());
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Sincronização com o CRM falhou definitivamente',
        expect.objectContaining({ description: expect.stringContaining('crm fora do ar') }),
      ),
    );
    expect(toast.warning).not.toHaveBeenCalled();
    expect(onSynced).not.toHaveBeenCalled();
    expect(JSON.parse(window.localStorage.getItem('sicoob:quote-crm-sync-queue') ?? '[]')).toEqual([]);
  });
});
