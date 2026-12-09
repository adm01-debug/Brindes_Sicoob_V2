import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

import { supabase } from '@/integrations/supabase/client';
import { checkRateLimit } from '@/lib/rateLimitCheck';

const invoke = supabase.functions.invoke as unknown as Mock;

beforeEach(() => vi.clearAllMocks());

describe('checkRateLimit', () => {
  it('libera quando a edge responde 200', async () => {
    invoke.mockResolvedValue({ data: { allowed: true, remaining: 4 }, error: null });
    await expect(checkRateLimit('login')).resolves.toEqual({ allowed: true });
    expect(invoke).toHaveBeenCalledWith('rate-limit-check', { body: { endpoint: 'login' } });
  });

  it('bloqueia no 429 usando o cabeçalho Retry-After', async () => {
    const context = new Response('{}', { status: 429, headers: { 'Retry-After': '37' } });
    invoke.mockResolvedValue({ data: null, error: { message: 'limite', context } });
    await expect(checkRateLimit('login')).resolves.toEqual({ allowed: false, retryAfterSeconds: 37 });
  });

  it('bloqueia no 429 lendo retryAfter do corpo quando o cabeçalho falta', async () => {
    const context = new Response(JSON.stringify({ retryAfter: 12 }), { status: 429 });
    invoke.mockResolvedValue({ data: null, error: { message: 'limite', context } });
    await expect(checkRateLimit('approval')).resolves.toEqual({ allowed: false, retryAfterSeconds: 12 });
  });

  it('usa 60 s quando o 429 não informa o prazo', async () => {
    const context = new Response('não é json', { status: 429 });
    invoke.mockResolvedValue({ data: null, error: { message: 'limite', context } });
    await expect(checkRateLimit('login')).resolves.toEqual({ allowed: false, retryAfterSeconds: 60 });
  });

  it('fail-open: erro que não é 429 e exceção liberam o acesso', async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { message: 'x', context: new Response('{}', { status: 500 }) } });
    await expect(checkRateLimit('login')).resolves.toEqual({ allowed: true });
    invoke.mockResolvedValueOnce({ data: null, error: { message: 'sem contexto' } });
    await expect(checkRateLimit('login')).resolves.toEqual({ allowed: true });
    invoke.mockRejectedValueOnce(new Error('rede'));
    await expect(checkRateLimit('login')).resolves.toEqual({ allowed: true });
  });
});
