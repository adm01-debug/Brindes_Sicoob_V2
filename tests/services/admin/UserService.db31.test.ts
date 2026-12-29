/**
 * DB-31: o papel Dev não pode ser trocado por escrita direta em `user_roles`.
 * Antes desta regra, a tela de usuários dava UPDATE na tabela e qualquer sessão
 * de supervisor virava Dev sem confirmação dupla.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
const eq = vi.fn();
const update = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ update }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...args: unknown[]) => from(...(args as [])),
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
  },
}));

const { UserService } = await import('@/services/admin/UserService');

describe('UserService.updateRole (DB-31)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    eq.mockResolvedValue({ error: null });
  });

  it('chama o fluxo dedicado promote_dev com o token de step-up', async () => {
    invoke.mockResolvedValue({ data: { success: true }, error: null });

    await UserService.updateRole('u-1', 'dev', {
      flow: 'promote_dev',
      token: 'a'.repeat(40),
      reason: 'assumiu a operacao tecnica',
    });

    expect(invoke).toHaveBeenCalledWith('manage-users', {
      body: {
        action: 'promote_dev',
        user_id: 'u-1',
        step_up_token: 'a'.repeat(40),
        reason: 'assumiu a operacao tecnica',
      },
    });
    expect(from).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('chama o fluxo dedicado demote_dev ao rebaixar', async () => {
    invoke.mockResolvedValue({ data: { success: true }, error: null });

    await UserService.updateRole('u-2', 'supervisor', {
      flow: 'demote_dev',
      token: 'b'.repeat(40),
      reason: 'saiu da operacao tecnica',
    });

    expect((invoke.mock.calls[0]?.[1] as { body: { action: string } }).body.action).toBe('demote_dev');
    expect(update).not.toHaveBeenCalled();
  });

  it('propaga a recusa do banco em vez de engolir', async () => {
    invoke.mockResolvedValue({ data: { error: 'step_up_invalid', message: 'Verificação dupla expirou' }, error: null });

    await expect(
      UserService.updateRole('u-3', 'dev', { flow: 'promote_dev', token: 'c'.repeat(40), reason: 'motivo valido aqui' }),
    ).rejects.toThrow('Verificação dupla expirou');
    expect(update).not.toHaveBeenCalled();
  });

  it('mantém a troca direta para papeis que nao envolvem Dev', async () => {
    await UserService.updateRole('u-4', 'agente');

    expect(from).toHaveBeenCalledWith('user_roles');
    expect(update).toHaveBeenCalledWith({ role: 'vendedor' });
    expect(invoke).not.toHaveBeenCalled();
  });
});
