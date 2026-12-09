import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const invoke = vi.fn();
const orderBy = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
    from: vi.fn(() => ({
      select: () => ({ eq: () => ({ order: orderBy }) }),
    })),
  },
}));

// Objeto estável: `fetchReports` depende de `user`, e uma identidade nova a cada
// render dispararia a recarga em laço.
const usuario = vi.hoisted(() => ({ id: 'usuario-1' }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: usuario }),
}));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import {
  buildTogglePatch,
  describeSendNowFailure,
  getDeactivatedReason,
  useScheduledReports,
} from '@/hooks/useScheduledReports';

const NOW = '2026-12-09T12:00:00.000Z';

beforeEach(() => {
  vi.clearAllMocks();
  orderBy.mockResolvedValue({ data: [], error: null });
});

describe('sendNow', () => {
  it('invoca a edge com o report_id, avisa e recarrega a lista', async () => {
    invoke.mockResolvedValue({ data: { id: 'r1', status: 'sent' }, error: null });
    const { result } = renderHook(() => useScheduledReports());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let ok = false;
    await act(async () => { ok = await result.current.sendNow('r1'); });

    expect(ok).toBe(true);
    expect(invoke).toHaveBeenCalledWith('process-scheduled-reports', { body: { report_id: 'r1' } });
    expect(toast.success).toHaveBeenCalledWith('Relatório enviado', expect.anything());
    // Carga inicial + recarga depois do envio.
    expect(orderBy).toHaveBeenCalledTimes(2);
    expect(result.current.sendingId).toBeNull();
  });

  it('marca a linha em envio enquanto a edge responde (loading) e libera ao terminar', async () => {
    let resolver: (v: unknown) => void = () => {};
    invoke.mockReturnValue(new Promise((resolve) => { resolver = resolve; }));
    const { result } = renderHook(() => useScheduledReports());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let promessa: Promise<boolean> = Promise.resolve(false);
    act(() => { promessa = result.current.sendNow('r1'); });
    expect(result.current.sendingId).toBe('r1');

    await act(async () => { resolver({ data: { status: 'sent' }, error: null }); await promessa; });
    expect(result.current.sendingId).toBeNull();
  });

  it('erro HTTP da edge mostra a mensagem do codigo devolvido (429)', async () => {
    const context = new Response(JSON.stringify({ error: 'rate_limit_exceeded' }), { status: 429 });
    invoke.mockResolvedValue({ data: null, error: { message: 'non-2xx', context } });
    const { result } = renderHook(() => useScheduledReports());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let ok = true;
    await act(async () => { ok = await result.current.sendNow('r1'); });

    expect(ok).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('Relatório não enviado', {
      description: describeSendNowFailure('rate_limit_exceeded', 429),
    });
    expect(orderBy).toHaveBeenCalledTimes(1);
  });

  it('agendamento pausado pelo worker: avisa o motivo e recarrega', async () => {
    invoke.mockResolvedValue({ data: { id: 'r1', status: 'deactivated', error: 'conta_inativa' }, error: null });
    const { result } = renderHook(() => useScheduledReports());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let ok = true;
    await act(async () => { ok = await result.current.sendNow('r1'); });

    expect(ok).toBe(false);
    expect(toast.warning).toHaveBeenCalledWith('Agendamento pausado', { description: 'sua conta está inativa' });
    expect(orderBy).toHaveBeenCalledTimes(2);
  });

  it('falha de rede cai na mensagem generica e libera o botao', async () => {
    invoke.mockRejectedValue(new Error('rede'));
    const { result } = renderHook(() => useScheduledReports());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => { await result.current.sendNow('r1'); });

    expect(toast.error).toHaveBeenCalledWith('Relatório não enviado', {
      description: 'Não foi possível enviar o relatório agora.',
    });
    expect(result.current.sendingId).toBeNull();
  });
});

describe('carga da lista', () => {
  it('erro na consulta expõe loadError e a nova tentativa limpa', async () => {
    orderBy.mockResolvedValueOnce({ data: null, error: { message: 'falhou' } });
    const { result } = renderHook(() => useScheduledReports());
    await waitFor(() => expect(result.current.loadError).toBe(true));

    await act(async () => { await result.current.fetchReports(); });
    expect(result.current.loadError).toBe(false);
  });
});

describe('describeSendNowFailure', () => {
  it.each([
    ['agendamento_pausado', 409, 'Este agendamento está pausado. Reative-o para enviar.'],
    ['agendamento_nao_encontrado', 404, 'Agendamento não encontrado. Atualize a lista.'],
    ['provedor_email_nao_configurado', 503, 'O envio de e-mail ainda não está configurado. Tente mais tarde.'],
    [null, 429, 'Muitos envios seguidos. Aguarde alguns minutos para enviar de novo.'],
    [null, null, 'Não foi possível enviar o relatório agora.'],
  ])('%s / %s', (code, status, texto) => {
    expect(describeSendNowFailure(code, status)).toBe(texto);
  });
});

describe('pausa automática', () => {
  it('traduz o motivo gravado pelo worker', () => {
    expect(getDeactivatedReason({ deactivated_reason: 'acesso_revogado' })).toBe('seu acesso foi revogado');
    expect(getDeactivatedReason({ deactivated_reason: 'qualquer_coisa' })).toBe('motivo não identificado');
    expect(getDeactivatedReason({})).toBeNull();
    expect(getDeactivatedReason(null)).toBeNull();
  });

  it('reativar remove o motivo de filters; pausar mantém', () => {
    const filters = { deactivated_reason: 'conta_inativa', periodo: 'mes' };
    expect(buildTogglePatch(true, 'a@b.c', NOW, filters)).toEqual({
      is_active: true,
      updated_at: NOW,
      email_to: 'a@b.c',
      filters: { periodo: 'mes' },
    });
    expect(buildTogglePatch(false, 'a@b.c', NOW, filters)).toEqual({ is_active: false, updated_at: NOW });
  });
});
