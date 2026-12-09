import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const calls: Array<[string, unknown[]]> = [];
let resposta: { data: unknown; error: unknown; count?: number | null };

const builder: Record<string, unknown> = {};
for (const metodo of ['select', 'order', 'range', 'eq', 'insert', 'update', 'delete', 'single']) {
  builder[metodo] = (...args: unknown[]) => {
    calls.push([metodo, args]);
    return builder;
  };
}
builder.then = (resolve: (v: unknown) => unknown) => resolve(resposta);

const from = vi.fn((_tabela: string) => builder);
const invoke = vi.fn();
const getUser = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (t: string) => from(t), functions: { invoke: (...a: unknown[]) => invoke(...a) }, auth: { getUser: () => getUser() } },
}));

import {
  COLUNAS_DESTINO,
  useCreateNotificationWebhook,
  useDeleteNotificationWebhook,
  useNotificationWebhookLogs,
  useNotificationWebhooks,
  useTestNotificationWebhook,
  useToggleNotificationWebhook,
} from '@/hooks/useNotificationWebhooks';
import { DESTINO_FORM_INICIAL } from '@/lib/notification-webhooks';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  calls.length = 0;
  from.mockClear();
  invoke.mockReset();
  getUser.mockReset();
  getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
  resposta = { data: [], error: null, count: 0 };
});

describe('colunas lidas', () => {
  it('nunca pede a coluna legada `secret`', () => {
    expect(COLUNAS_DESTINO.split(',').map((c) => c.trim())).not.toContain('secret');
    expect(COLUNAS_DESTINO).toContain('secret_ref');
  });
});

describe('useNotificationWebhooks', () => {
  it('lê webhook_configs sem select * e do mais novo para o mais antigo', async () => {
    resposta = { data: [{ id: 'd1', name: 'CRM' }], error: null };
    const { result } = renderHook(() => useNotificationWebhooks(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(from).toHaveBeenCalledWith('webhook_configs');
    expect(calls).toContainEqual(['select', [COLUNAS_DESTINO]]);
    expect(calls).toContainEqual(['order', ['created_at', { ascending: false }]]);
    expect(result.current.data).toHaveLength(1);
  });

  it('propaga o erro do banco', async () => {
    resposta = { data: null, error: new Error('permission denied') };
    const { result } = renderHook(() => useNotificationWebhooks(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe('permission denied');
  });
});

describe('useCreateNotificationWebhook', () => {
  const valores = { ...DESTINO_FORM_INICIAL, name: 'CRM', system: 'crm', url: 'https://crm.exemplo.com/h', events: ['quote.created'] };

  it('grava só colunas permitidas, com autoria e secret_ref gerado, sem enviar segredo', async () => {
    resposta = { data: { id: 'd1' }, error: null };
    const { result } = renderHook(() => useCreateNotificationWebhook(), { wrapper });
    await act(async () => { await result.current.mutateAsync(valores); });

    const insert = calls.find(([m]) => m === 'insert')?.[1][0] as Record<string, unknown>;
    expect(insert).toMatchObject({ user_id: 'u1', name: 'CRM', system: 'crm', url: 'https://crm.exemplo.com/h', events: ['quote.created'], max_retries: 3, retry_delay_seconds: 60 });
    expect(insert.secret_ref).toMatch(/^OUTBOUND_WEBHOOK_SECRET_NOTIF_[A-Z0-9]{10}$/);
    expect(insert).not.toHaveProperty('secret');
    expect(insert).not.toHaveProperty('assinar');
  });

  it('sem assinatura grava secret_ref nulo', async () => {
    resposta = { data: { id: 'd1' }, error: null };
    const { result } = renderHook(() => useCreateNotificationWebhook(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ ...valores, assinar: false }); });
    expect((calls.find(([m]) => m === 'insert')?.[1][0] as Record<string, unknown>).secret_ref).toBeNull();
  });

  it('sem sessão não toca no banco', async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const { result } = renderHook(() => useCreateNotificationWebhook(), { wrapper });
    await act(async () => { await expect(result.current.mutateAsync(valores)).rejects.toThrow('Sessão expirada'); });
    expect(from).not.toHaveBeenCalled();
  });
});

describe('useToggleNotificationWebhook', () => {
  it('reativar zera falhas seguidas e o motivo da auto-desativação', async () => {
    const { result } = renderHook(() => useToggleNotificationWebhook(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ id: 'd1', ativo: true }); });
    expect(calls).toContainEqual(['update', [{ is_active: true, consecutive_failures: 0, auto_disabled_at: null, auto_disabled_reason: null }]]);
    expect(calls).toContainEqual(['eq', ['id', 'd1']]);
  });

  it('desativar só muda is_active', async () => {
    const { result } = renderHook(() => useToggleNotificationWebhook(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ id: 'd1', ativo: false }); });
    expect(calls).toContainEqual(['update', [{ is_active: false }]]);
  });
});

describe('useDeleteNotificationWebhook', () => {
  it('remove pelo id', async () => {
    const { result } = renderHook(() => useDeleteNotificationWebhook(), { wrapper });
    await act(async () => { await result.current.mutateAsync('d1'); });
    expect(from).toHaveBeenCalledWith('webhook_configs');
    expect(calls).toContainEqual(['delete', []]);
    expect(calls).toContainEqual(['eq', ['id', 'd1']]);
  });
});

describe('useTestNotificationWebhook', () => {
  it('chama o dispatcher em modo de teste do destino com payload de exemplo', async () => {
    invoke.mockResolvedValue({ data: { ok: true, success: true, status_code: 200, latency_ms: 10 }, error: null });
    const { result } = renderHook(() => useTestNotificationWebhook(), { wrapper });
    let r: unknown;
    await act(async () => { r = await result.current.mutateAsync({ id: 'd1', evento: 'quote.created' }); });

    expect(invoke).toHaveBeenCalledWith('webhook-dispatcher', {
      body: expect.objectContaining({ event: 'quote.created', test_mode: true, test_config_id: 'd1', payload: expect.any(Object) }),
    });
    expect(r).toMatchObject({ success: true, status_code: 200 });
  });

  it('propaga erro da edge', async () => {
    invoke.mockResolvedValue({ data: null, error: new Error('403') });
    const { result } = renderHook(() => useTestNotificationWebhook(), { wrapper });
    await act(async () => { await expect(result.current.mutateAsync({ id: 'd1', evento: 'quote.created' })).rejects.toThrow('403'); });
  });
});

describe('useNotificationWebhookLogs', () => {
  it('não consulta sem destino escolhido', () => {
    renderHook(() => useNotificationWebhookLogs({ webhookId: null }), { wrapper });
    expect(from).not.toHaveBeenCalled();
  });

  it('pagina por destino, mais recentes primeiro, e filtra falhas', async () => {
    resposta = { data: [{ id: 'l1' }], error: null, count: 45 };
    const { result } = renderHook(() => useNotificationWebhookLogs({ webhookId: 'd1', somenteFalhas: true, page: 2, pageSize: 20 }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(from).toHaveBeenCalledWith('webhook_logs');
    expect(calls).toContainEqual(['eq', ['webhook_id', 'd1']]);
    expect(calls).toContainEqual(['eq', ['success', false]]);
    expect(calls).toContainEqual(['order', ['created_at', { ascending: false }]]);
    expect(calls).toContainEqual(['range', [20, 39]]);
    expect(result.current.data).toMatchObject({ totalCount: 45, totalPages: 3 });
  });

  it('sem filtro de falhas não filtra success', async () => {
    const { result } = renderHook(() => useNotificationWebhookLogs({ webhookId: 'd1' }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(calls.some(([m, a]) => m === 'eq' && a[0] === 'success')).toBe(false);
  });
});
