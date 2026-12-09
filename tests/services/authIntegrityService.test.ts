import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke } } }));

import {
  AuthIntegrityInputError,
  checkAuthIntegrity,
  normalizeEmails,
  parseEmailLines,
} from '@/services/authIntegrityService';

describe('authIntegrityService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('normaliza: trim, minúsculas, dedupe e descarta vazios', () => {
    expect(normalizeEmails([' A@x.com ', 'a@x.com', '', '  ', 'b@x.com'])).toEqual(['a@x.com', 'b@x.com']);
  });

  it('parseEmailLines aceita quebra de linha, vírgula e ponto e vírgula', () => {
    expect(parseEmailLines('a@x.com\nb@x.com, c@x.com;A@x.com\n\n')).toEqual(['a@x.com', 'b@x.com', 'c@x.com']);
  });

  it('invoca a edge com os e-mails normalizados e devolve o veredito', async () => {
    const veredito = { 'a@x.com': { isValid: true }, 'b@x.com': { isValid: false, reason: 'Inexistente' } };
    mocks.invoke.mockResolvedValue({ data: veredito, error: null });
    await expect(checkAuthIntegrity([' A@x.com', 'b@x.com'])).resolves.toEqual(veredito);
    expect(mocks.invoke).toHaveBeenCalledWith('auth-integrity-check', { body: { emails: ['a@x.com', 'b@x.com'] } });
  });

  it('recusa localmente lista vazia, mais de 20 e e-mail inválido, sem chamar a edge', async () => {
    await expect(checkAuthIntegrity(['  '])).rejects.toBeInstanceOf(AuthIntegrityInputError);
    const muitos = Array.from({ length: 21 }, (_, i) => `u${i}@x.com`);
    await expect(checkAuthIntegrity(muitos)).rejects.toThrow(/no máximo 20/);
    await expect(checkAuthIntegrity(['sem-arroba'])).rejects.toThrow(/inválido/);
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('propaga a mensagem do corpo do erro HTTP da edge', async () => {
    const context = new Response(JSON.stringify({ error: 'Falha no diagnóstico de autenticação' }), { status: 500 });
    mocks.invoke.mockResolvedValue({ data: null, error: { message: 'non-2xx', context } });
    await expect(checkAuthIntegrity(['a@x.com'])).rejects.toThrow('Falha no diagnóstico de autenticação');
  });

  it('traduz 403 em mensagem de acesso negado (dev + aal2)', async () => {
    const context = new Response('{}', { status: 403 });
    mocks.invoke.mockResolvedValue({ data: null, error: { message: 'non-2xx', context } });
    await expect(checkAuthIntegrity(['a@x.com'])).rejects.toThrow(/dev com MFA/);
  });

  it('erro sem corpo legível cai na mensagem genérica; corpo { error } em 200 também falha', async () => {
    mocks.invoke.mockResolvedValueOnce({ data: null, error: new Error('rede') });
    await expect(checkAuthIntegrity(['a@x.com'])).rejects.toThrow('Falha no diagnóstico de autenticação');
    mocks.invoke.mockResolvedValueOnce({ data: { error: 'boom' }, error: null });
    await expect(checkAuthIntegrity(['a@x.com'])).rejects.toThrow('boom');
  });
});
