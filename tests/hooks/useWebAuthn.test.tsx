import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
const from = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) }, from: (...a: unknown[]) => from(...a) },
}));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));

import { useWebAuthn } from '../../src/hooks/useWebAuthn';

interface Builder {
  select: () => Builder;
  eq: () => Builder;
  order: () => Builder;
  delete: () => Builder;
  then: (r: (v: unknown) => void) => void;
}

function builder(resultado: unknown): Builder {
  const b = {} as Builder;
  for (const m of ['select', 'eq', 'order', 'delete'] as const) b[m] = () => b;
  b.then = (resolve) => resolve(resultado);
  return b;
}

describe('useWebAuthn', () => {
  beforeEach(() => {
    invoke.mockReset();
    from.mockReset();
  });

  it('recusa registrar quando o navegador nao suporta WebAuthn', async () => {
    const { result } = renderHook(() => useWebAuthn());
    expect(result.current.isSupported).toBe(false);
    await act(async () => {
      expect(await result.current.registerPasskey('id', 'conta@example.invalid')).toBe(false);
    });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('carrega as passkeys do usuario a partir do banco', async () => {
    const linhas = [
      { id: 'p1', user_id: 'u1', credential_id: 'c1', device_name: 'Windows (Windows Hello)' },
    ];
    from.mockReturnValue(builder({ data: linhas, error: null }));

    const { result } = renderHook(() => useWebAuthn());
    await act(async () => {
      await result.current.fetchPasskeys('u1');
    });
    expect(from).toHaveBeenCalledWith('user_passkeys');
    expect(result.current.passkeys).toEqual(linhas);
  });

  it('nao grava auth sem desafio: erro da edge vira falha explicita', async () => {
    invoke.mockResolvedValue({ data: { error: 'Desafio expirado. Tente novamente.' }, error: null });
    from.mockReturnValue(builder({ data: [], error: null }));

    globalThis.PublicKeyCredential = class {} as never;
    Object.defineProperty(navigator, 'credentials', { value: {}, configurable: true });

    const { result, rerender } = renderHook(() => useWebAuthn());
    rerender();

    await act(async () => {
      await result.current.registerPasskey('u1', 'conta@example.invalid');
    });
    expect(invoke).toHaveBeenCalledWith('webauthn', { body: { action: 'registration-options' } });
    expect(result.current.passkeys).toEqual([]);
  });

  it('remove a passkey do estado apos o delete no banco', async () => {
    from.mockReturnValueOnce(builder({ error: null }));

    const { result } = renderHook(() => useWebAuthn());
    await act(async () => {
      expect(await result.current.deletePasskey('p1')).toBe(true);
    });
    expect(result.current.passkeys).toEqual([]);
  });
});
