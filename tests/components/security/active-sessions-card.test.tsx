/**
 * DOC-14: a conta precisa conseguir derrubar os acessos abertos — e, desde a
 * reautenticação, só depois de provar a senha (quem esqueceu a sessão aberta
 * num aparelho alheio não pode derrubar as outras sem a senha).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ signOut: vi.fn(), pedir: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signOut: mocks.signOut } },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { email: 'a@b.com' } }) }));
vi.mock('@/hooks/useReauthentication', () => ({
  useReauthentication: () => ({
    pedir: mocks.pedir,
    dialogo: { aberto: false, email: '', segundosBloqueado: 0, cancelar: vi.fn(), confirmar: vi.fn() },
  }),
}));
vi.mock('@/components/security/ReauthDialog', () => ({ ReauthDialog: () => null }));

import { ActiveSessionsCard } from '@/components/security/ActiveSessionsCard';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.pedir.mockResolvedValue(true);
});

describe('ActiveSessionsCard', () => {
  it('encerra apenas as outras sessoes', async () => {
    render(<ActiveSessionsCard />);
    fireEvent.click(screen.getByRole('button', { name: /Sair dos outros aparelhos/i }));
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'others' }));
    expect(mocks.pedir).toHaveBeenCalledWith('a@b.com');
  });

  it('encerra todas as sessoes quando pedido', async () => {
    render(<ActiveSessionsCard />);
    fireEvent.click(screen.getByRole('button', { name: /Sair de todos os lugares/i }));
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'global' }));
  });

  it('sem confirmar a senha, nenhuma sessao e derrubada', async () => {
    mocks.pedir.mockResolvedValue(false);
    render(<ActiveSessionsCard />);
    fireEvent.click(screen.getByRole('button', { name: /Sair dos outros aparelhos/i }));
    await waitFor(() => expect(mocks.pedir).toHaveBeenCalled());
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it('erro nao vira sucesso silencioso', async () => {
    const { toast } = await import('sonner');
    mocks.signOut.mockResolvedValue({ error: { message: 'falhou' } });
    render(<ActiveSessionsCard />);
    fireEvent.click(screen.getByRole('button', { name: /Sair dos outros aparelhos/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });
});
