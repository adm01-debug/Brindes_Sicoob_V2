import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

import { supabase } from '@/integrations/supabase/client';
import { countryNameFromCode, fetchVisitorInfo, resetVisitorInfoCache } from '@/lib/visitorInfo';

const invoke = supabase.functions.invoke as unknown as Mock;

beforeEach(() => {
  vi.clearAllMocks();
  resetVisitorInfoCache();
});

describe('fetchVisitorInfo', () => {
  it('chama a edge get-visitor-info e normaliza a resposta', async () => {
    invoke.mockResolvedValue({ data: { ip: ' 1.2.3.4 ', city: 'Curitiba', country_code: 'br' }, error: null });
    await expect(fetchVisitorInfo()).resolves.toEqual({ ip: '1.2.3.4', city: 'Curitiba', countryCode: 'BR' });
    expect(invoke).toHaveBeenCalledWith('get-visitor-info');
  });

  it('guarda em cache e junta chamadas simultâneas (limite de 30/min da edge)', async () => {
    invoke.mockResolvedValue({ data: { ip: '1.2.3.4', city: null, country_code: null }, error: null });
    await Promise.all([fetchVisitorInfo(), fetchVisitorInfo(), fetchVisitorInfo()]);
    await fetchVisitorInfo();
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it('devolve null em erro da edge, em corpo inválido e em exceção, sem cachear a falha', async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    await expect(fetchVisitorInfo()).resolves.toBeNull();
    invoke.mockResolvedValueOnce({ data: 'texto', error: null });
    await expect(fetchVisitorInfo()).resolves.toBeNull();
    invoke.mockResolvedValueOnce({ data: { ip: null, city: null, country_code: null }, error: null });
    await expect(fetchVisitorInfo()).resolves.toBeNull();
    invoke.mockRejectedValueOnce(new Error('rede'));
    await expect(fetchVisitorInfo()).resolves.toBeNull();
    invoke.mockResolvedValueOnce({ data: { ip: '5.6.7.8' }, error: null });
    await expect(fetchVisitorInfo()).resolves.toMatchObject({ ip: '5.6.7.8' });
    expect(invoke).toHaveBeenCalledTimes(5);
  });
});

describe('countryNameFromCode', () => {
  it('traduz o código ISO para português', () => {
    expect(countryNameFromCode('br')).toBe('Brasil');
    expect(countryNameFromCode('PT')).toBe('Portugal');
  });
});
