import { describe, expect, it, vi } from 'vitest';
import { createReadOnlyCrmFetch } from '../../supabase/functions/_shared/external-read-only';

const URL_CRM = 'https://crm.exemplo.test/rest/v1/companies';

describe('conexão do portal com o CRM', () => {
  it.each(['POST', 'PATCH', 'PUT', 'DELETE', 'post'])('recusa %s antes de sair para a rede', (method) => {
    const rede = vi.fn();
    expect(() => createReadOnlyCrmFetch(rede)(URL_CRM, { method })).toThrow('CRM_READ_ONLY');
    expect(() => createReadOnlyCrmFetch(rede)(new Request(URL_CRM, { method }))).toThrow('CRM_READ_ONLY');
    expect(rede).not.toHaveBeenCalled();
  });

  it.each([undefined, 'GET', 'HEAD'])('repassa leitura (%s) sem alterar a requisição', async (method) => {
    const resposta = new Response(null);
    const rede = vi.fn().mockResolvedValue(resposta);
    const init = method ? { method } : undefined;
    await expect(createReadOnlyCrmFetch(rede)(URL_CRM, init)).resolves.toBe(resposta);
    expect(rede).toHaveBeenCalledWith(URL_CRM, init);
  });
});
