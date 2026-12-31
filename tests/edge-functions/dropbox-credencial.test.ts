import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const segredos: Record<string, string | undefined> = {};
const buscar = vi.fn();
const carregar = async () => {
  vi.resetModules();
  return import('../../supabase/functions/dropbox-list/credencial');
};
const RENOVACAO = { DROPBOX_REFRESH_TOKEN: 'renova', DROPBOX_APP_KEY: 'chave', DROPBOX_APP_SECRET: 'segredo' };

describe('credencial do Dropbox', () => {
  beforeEach(() => {
    for (const nome of Object.keys(segredos)) delete segredos[nome];
    buscar.mockReset();
    let n = 0;
    buscar.mockImplementation(async () => Response.json({ access_token: `novo-${++n}`, expires_in: 14400 }));
    vi.stubGlobal('Deno', { env: { get: (nome: string) => segredos[nome] } });
    vi.useFakeTimers({ toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('gera o acesso pela renovação e reaproveita até perto de vencer', async () => {
    Object.assign(segredos, RENOVACAO);
    const { obterToken, temCredencial } = await carregar();
    expect(temCredencial()).toBe(true);
    expect(await obterToken(buscar)).toBe('novo-1');
    expect(await obterToken(buscar)).toBe('novo-1');
    const [, url, init] = buscar.mock.calls[0];
    expect(url).toBe('https://api.dropboxapi.com/oauth2/token');
    expect(Object.fromEntries(new URLSearchParams(init.body))).toEqual({
      grant_type: 'refresh_token', refresh_token: 'renova', client_id: 'chave', client_secret: 'segredo',
    });

    vi.setSystemTime(Date.now() + 3.95 * 3600 * 1000);
    expect(await obterToken(buscar)).toBe('novo-2');
  });

  it('sem renovação completa, usa o token fixo e não chama o Dropbox', async () => {
    Object.assign(segredos, { DROPBOX_REFRESH_TOKEN: 'renova', DROPBOX_ACCESS_TOKEN: 'fixo' });
    const { obterToken } = await carregar();
    expect(await obterToken(buscar)).toBe('fixo');
    expect(buscar).not.toHaveBeenCalled();
  });

  it('sem nenhuma credencial, avisa que não está conectado', async () => {
    const { obterToken, temCredencial } = await carregar();
    expect(temCredencial()).toBe(false);
    expect(await obterToken(buscar)).toBeNull();
  });

  it('renovação recusada vira erro claro, sem registrar o corpo da resposta', async () => {
    Object.assign(segredos, RENOVACAO);
    buscar.mockResolvedValue(Response.json({ error_description: 'renova inválido' }, { status: 400 }));
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { obterToken } = await carregar();
    await expect(obterToken(buscar)).rejects.toThrow('Não foi possível renovar o acesso ao Dropbox');
    expect(JSON.stringify(erro.mock.calls)).not.toContain('renova inválido');
  });
});
