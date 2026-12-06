/**
 * DOC-14: a conta precisa conseguir derrubar os acessos abertos.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ signOut: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signOut: mocks.signOut } },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ActiveSessionsCard } from '@/components/security/ActiveSessionsCard';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.signOut.mockResolvedValue({ error: null });
});

describe('ActiveSessionsCard', () => {
  it('encerra apenas as outras sessoes', async () => {
    render(<ActiveSessionsCard />);
    fireEvent.click(screen.getByRole('button', { name: /Sair dos outros aparelhos/i }));
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'others' }));
  });

  it('encerra todas as sessoes quando pedido', async () => {
    render(<ActiveSessionsCard />);
    fireEvent.click(screen.getByRole('button', { name: /Sair de todos os lugares/i }));
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'global' }));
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
