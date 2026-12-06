/**
 * O registro de evento de uso nunca pode derrubar o fluxo do usuário: falha de
 * RLS ou de rede vira log, não exceção. E o payload precisa ser o que a tabela
 * `telemetry_logs` espera.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  from: vi.fn(),
  getUser: vi.fn(),
  warn: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mocks.from, auth: { getUser: mocks.getUser } },
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: mocks.warn, error: vi.fn(), info: vi.fn() } }));

import { registrarEventoDeUso, EVENTO_ORCAMENTO_CRIADO } from '@/lib/usage-telemetry';

describe('registrarEventoDeUso', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockReturnValue({ insert: mocks.insert });
    mocks.insert.mockResolvedValue({ error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
  });

  it('grava em telemetry_logs com o usuário autenticado e o metadata recebido', async () => {
    await registrarEventoDeUso(EVENTO_ORCAMENTO_CRIADO, { quote_id: 'q-1', itens: 2 });

    expect(mocks.from).toHaveBeenCalledWith('telemetry_logs');
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        event_name: 'orcamento_criado',
        user_id: 'user-1',
        metadata: { quote_id: 'q-1', itens: 2 },
      }),
    );
  });

  it('grava user_id nulo quando ninguém está autenticado', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    await registrarEventoDeUso(EVENTO_ORCAMENTO_CRIADO);

    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: null }));
  });

  it('não lança quando o banco recusa a escrita', async () => {
    mocks.insert.mockResolvedValue({ error: { code: '42501', message: 'permission denied' } });

    await expect(registrarEventoDeUso(EVENTO_ORCAMENTO_CRIADO)).resolves.toBeUndefined();
    expect(mocks.warn).toHaveBeenCalled();
  });

  it('não lança quando a chamada explode', async () => {
    mocks.getUser.mockRejectedValue(new Error('rede caiu'));

    await expect(registrarEventoDeUso(EVENTO_ORCAMENTO_CRIADO)).resolves.toBeUndefined();
    expect(mocks.warn).toHaveBeenCalled();
  });
});
