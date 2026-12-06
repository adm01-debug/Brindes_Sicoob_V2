/**
 * Segundo fator alcancavel pelo usuario comum (ADM-21).
 *
 * `MfaEnrollmentDialog` existia mas so era montado dentro dos gates de admin
 * (`AdminRoute`, `DevRoute`, `MfaGate`). Fora do admin, a conta nao tinha como
 * ativar 2FA pelo perfil. O card em `MeuPerfilPage` fecha essa lacuna.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  listFactors: vi.fn(),
  unenroll: vi.fn(),
  user: { id: 'u-1', email: 'a@b.com' },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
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
vi.mock('@/components/security/MfaEnrollmentDialog', () => ({
  MfaEnrollmentDialog: ({ open }: { open: boolean }) => (open ? <div>dialogo-2fa-aberto</div> : null),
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
});

describe('MeuPerfilPage — segundo fator', () => {
  it('abre o fluxo de ativacao quando nao ha fator verificado', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Ativar segundo fator/i }));
    expect(screen.getByText('dialogo-2fa-aberto')).toBeTruthy();
  });

  it('mostra o fator ativo e permite desativar', async () => {
    mocks.listFactors.mockResolvedValue({
      data: { totp: [{ id: 'f-1', status: 'verified' }] },
      error: null,
    });
    renderPage();
    expect(await screen.findByText('Ativo')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Desativar/i }));
    await waitFor(() => expect(mocks.unenroll).toHaveBeenCalledWith({ factorId: 'f-1' }));
  });

  it('erro na consulta nao vira "Inativo"', async () => {
    mocks.listFactors.mockRejectedValue(new Error('falhou'));
    renderPage();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Inativo')).toBeNull();
  });
});
