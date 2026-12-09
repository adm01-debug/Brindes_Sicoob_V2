import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mocks.invoke } },
}));

import { runFixedUsersSeed } from '@/lib/qa-seed';

function erroHttp(status: number, corpo: unknown) {
  return {
    message: 'Edge Function returned a non-2xx status code',
    context: new Response(JSON.stringify(corpo), { status }),
  };
}

describe('runFixedUsersSeed (edge sicoob-seed)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sucesso: invoca sicoob-seed e normaliza o relatório', async () => {
    mocks.invoke.mockResolvedValue({
      data: { message: 'ok', report: { recreated: ['a@x'], updated: ['b@x'] } },
      error: null,
    });
    const r = await runFixedUsersSeed();
    expect(mocks.invoke).toHaveBeenCalledWith('sicoob-seed', { body: {} });
    expect(r).toEqual({ recreated: ['a@x'], updated: ['b@x'], failures: [] });
  });

  it('503 test_password_not_configured vira mensagem em português', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: erroHttp(503, { error: 'test_password_not_configured' }) });
    await expect(runFixedUsersSeed()).rejects.toThrow(/SICOOB_TEST_USER_PASSWORD/);
  });

  it('seed_failed resume o relatório parcial sem expor e-mails', async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: erroHttp(500, {
        error: 'seed_failed',
        partial_report: { recreated: ['a@x'], updated: [], failures: [{ email: 'b@x', error: 'operation_failed' }] },
      }),
    });
    const erro = await runFixedUsersSeed().catch((e: Error) => e);
    expect(erro).toBeInstanceOf(Error);
    expect((erro as Error).message).toBe('O seed fixo falhou (1 falha(s); 1 recriado(s), 0 atualizado(s) antes de parar).');
  });

  it('403 de quem não é dev propaga a mensagem do invoke quando não há corpo', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: { message: 'Forbidden' } });
    await expect(runFixedUsersSeed()).rejects.toThrow('Forbidden');
  });

  it('200 sem report é tratado como falha, nunca como sucesso', async () => {
    mocks.invoke.mockResolvedValue({ data: {}, error: null });
    await expect(runFixedUsersSeed()).rejects.toThrow();
  });
});
