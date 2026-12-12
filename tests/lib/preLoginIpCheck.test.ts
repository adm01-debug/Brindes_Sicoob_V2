import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

import { supabase } from '@/integrations/supabase/client';
import { checkPreLoginIp } from '@/lib/preLoginIpCheck';

const invoke = supabase.functions.invoke as unknown as Mock;

beforeEach(() => vi.clearAllMocks());

describe('checkPreLoginIp', () => {
  it('libera quando a edge responde allowed: true', async () => {
    invoke.mockResolvedValue({ data: { allowed: true, reason: 'ok' }, error: null });
    await expect(checkPreLoginIp('user@coop.com.br')).resolves.toEqual({ allowed: true, reason: 'ok' });
    expect(invoke).toHaveBeenCalledWith('pre-login-ip-check', { body: { email: 'user@coop.com.br' } });
  });

  it('bloqueia quando a edge responde allowed: false', async () => {
    invoke.mockResolvedValue({ data: { allowed: false, reason: 'ip_bloqueado' }, error: null });
    await expect(checkPreLoginIp('user@coop.com.br')).resolves.toEqual({ allowed: false, reason: 'ip_bloqueado' });
  });

  it('fail-open: erro da edge libera o acesso no cliente', async () => {
    invoke.mockResolvedValue({ data: null, error: { message: 'falha' } });
    await expect(checkPreLoginIp('user@coop.com.br')).resolves.toEqual({ allowed: true, reason: 'indisponivel' });
  });

  it('fail-open: exceção de rede libera o acesso no cliente', async () => {
    invoke.mockRejectedValue(new Error('rede'));
    await expect(checkPreLoginIp('user@coop.com.br')).resolves.toEqual({ allowed: true, reason: 'erro_cliente' });
  });
});
