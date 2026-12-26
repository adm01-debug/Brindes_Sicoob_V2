/**
 * Sessoes encerraveis pelo usuario comum (DOC-14).
 *
 * `ActiveSessionsCard` foi escrito junto com a DOC-14 mas nunca foi montado: a
 * tela de perfil nao oferecia derrubar os outros aparelhos. Este teste trava o
 * card no perfil e o escopo correto de cada botao.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  listFactors: vi.fn(),
  unenroll: vi.fn(),
  signOut: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  user: { id: 'u-1', email: 'a@b.com' },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      signOut: mocks.signOut,
      mfa: { listFactors: mocks.listFactors, unenroll: mocks.unenroll },
      getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: vi.fn(async () => ({ data: null, error: null })) })) })),
    })),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: mocks.user, signOut: vi.fn() }),
}));
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));
vi.mock('@/components/security/MfaEnrollmentDialog', () => ({ MfaEnrollmentDialog: () => null }));
vi.mock('@/hooks/useReauthentication', () => ({
  useReauthentication: () => ({
    pedir: vi.fn(async () => true),
    dialogo: { aberto: false, email: '', segundosBloqueado: 0, cancelar: vi.fn(), confirmar: vi.fn() },
  }),
}));
vi.mock('@/components/security/ReauthDialog', () => ({ ReauthDialog: () => null }));
vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import MeuPerfilPage from '@/pages/MeuPerfilPage';

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MeuPerfilPage />
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.listFactors.mockResolvedValue({ data: { totp: [] }, error: null });
  mocks.unenroll.mockResolvedValue({ error: null });
  mocks.signOut.mockResolvedValue({ error: null });
});

describe('MeuPerfilPage ? sessoes e dispositivos', () => {
  it('monta o card de sessoes no perfil', async () => {
    renderPage();
    expect(await screen.findByText(/Sessoes e dispositivos/i)).toBeTruthy();
  });

  it('encerra apenas os outros aparelhos com scope=others', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Sair dos outros aparelhos/i }));
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'others' }));
    expect(mocks.signOut).not.toHaveBeenCalledWith({ scope: 'global' });
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Os outros aparelhos foram desconectados.');
  });

  it('encerra todas as sessoes com scope=global', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Sair de todos os lugares/i }));
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'global' }));
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Todas as sessoes foram encerradas.');
  });

  it('erro do provedor vira toast de erro, nao sucesso', async () => {
    mocks.signOut.mockResolvedValue({ error: { message: 'sem rede' } });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Sair dos outros aparelhos/i }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('sem rede'));
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });
});