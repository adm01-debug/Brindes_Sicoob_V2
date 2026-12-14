import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';

// ── Supabase mock — must be defined inside vi.mock factory ───────────────────
vi.mock('@/integrations/supabase/client', () => {
  const mockFrom = vi.fn(() => ({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: { message: 'not found' } }),
    update: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        then: vi.fn((cb: any) => cb({ error: null })),
      }),
    }),
  }));

  return {
    supabase: {
      auth: {
        mfa: {
          getAuthenticatorAssuranceLevel: vi.fn().mockResolvedValue({ data: { currentLevel: 'aal1', nextLevel: 'aal1' } }),
          listFactors: vi.fn().mockResolvedValue({ data: { totp: [] } }),
        },
        onAuthStateChange: vi.fn((cb: any) => {
          // Store callback in module-scoped variable
          (globalThis as any).__authCb = cb;
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        }),
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        signUp: vi.fn(),
        signInWithPassword: vi.fn(),
        signOut: vi.fn().mockResolvedValue({}),
      },
      from: mockFrom,
      rpc: vi.fn().mockResolvedValue({ data: [{ active: true, reason: 'active' }], error: null }),
    },
  };
});

// Dynamic import to get the mocked module
import { supabase } from '@/integrations/supabase/client';

type RespostaDeSessao = Awaited<ReturnType<typeof supabase.auth.getSession>>;

import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { getUxMetrics, trackUx } from '@/lib/uxMetrics';

// Also mock the prewarm import
vi.mock('@/lib/external-db-prewarm', () => ({
  prewarmExternalDb: vi.fn(),
}));

// ── Test consumer ────────────────────────────────────────────────────────────
function AuthConsumer() {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(auth.isLoading)}</span>
      <span data-testid="authenticated">{String(auth.isAuthenticated)}</span>
      <span data-testid="role">{auth.role ?? 'none'}</span>
      <span data-testid="isAdmin">{String(auth.isAdmin)}</span>
      <span data-testid="canManage">{String(auth.canManage)}</span>
      <span data-testid="isSeller">{String(auth.isVendedor)}</span>
    </div>
  );
}

function AuthSignOutConsumer() {
  const auth = useAuth();
  return <button onClick={() => void auth.signOut()}>sair</button>;
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as any).__authCb = null;
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: null } } as any);
    vi.mocked(supabase.rpc).mockResolvedValue({ data: [{ active: true, reason: 'active' }], error: null } as any);
  });

  it('throws error when useAuth is used outside AuthProvider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<AuthConsumer />)).toThrow('useAuth must be used within an AuthProvider');
    spy.mockRestore();
  });

  it('starts with isLoading=true then sets false when no session', async () => {
    await act(async () => {
      render(<AuthProvider><AuthConsumer /></AuthProvider>);
    });

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });
    expect(screen.getByTestId('authenticated').textContent).toBe('false');
    expect(screen.getByTestId('role').textContent).toBe('none');
  });

  it('sets up auth listener and calls getSession', async () => {
    await act(async () => {
      render(<AuthProvider><AuthConsumer /></AuthProvider>);
    });

    expect(supabase.auth.onAuthStateChange).toHaveBeenCalledTimes(1);
    expect(supabase.auth.getSession).toHaveBeenCalledTimes(1);
  });

  it('authenticates and loads admin role', async () => {
    const mockUser = { id: 'user-1', email: 'admin@test.com' };
    const mockSession = { user: mockUser };

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: { id: 'p1', user_id: 'user-1', email: 'admin@test.com', full_name: 'Admin' },
            error: null,
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              then: vi.fn((cb: any) => { cb({ error: null }); return Promise.resolve(); }),
            }),
          }),
        } as any;
      }
      if (table === 'user_roles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({ data: [{ role: 'admin' }], error: null }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: null, error: null }) } as any;
    });

    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: mockSession } } as any);

    await act(async () => {
      render(<AuthProvider><AuthConsumer /></AuthProvider>);
    });

    // Trigger auth state
    await act(async () => {
      const cb = (globalThis as any).__authCb;
      cb?.('SIGNED_IN', mockSession);
      await new Promise(r => setTimeout(r, 100));
    });

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
      expect(screen.getByTestId('authenticated').textContent).toBe('true');
    }, { timeout: 3000 });

    await waitFor(() => {
      expect(screen.getByTestId('isAdmin').textContent).toBe('true');
      expect(screen.getByTestId('canManage').textContent).toBe('true');
    });
  });

  it('falha de forma fechada quando a consulta de papéis falha', async () => {
    const mockUser = { id: 'user-2', email: 'seller@test.com' };
    const mockSession = { user: mockUser };

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: { id: 'p2', user_id: 'user-2', email: 'seller@test.com' },
            error: null,
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              then: vi.fn((cb: any) => { cb({ error: null }); return Promise.resolve(); }),
            }),
          }),
        } as any;
      }
      if (table === 'user_roles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({ data: null, error: { message: 'not found' } }),
        } as any;
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: null, error: null }) } as any;
    });

    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: mockSession } } as any);

    await act(async () => {
      render(<AuthProvider><AuthConsumer /></AuthProvider>);
    });

    await act(async () => {
      const cb = (globalThis as any).__authCb;
      cb?.('SIGNED_IN', mockSession);
      await new Promise(r => setTimeout(r, 100));
    });

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
      expect(screen.getByTestId('role').textContent).toBe('none');
      expect(screen.getByTestId('isSeller').textContent).toBe('false');
    }, { timeout: 3000 });
  });

  it('limpa os KPIs de navegação no logout, para não irem para o próximo login', async () => {
    const mockSession = { user: { id: 'user-ux', email: 'ux@test.com' } };
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: mockSession } } as any);

    await act(async () => {
      render(<AuthProvider><AuthSignOutConsumer /></AuthProvider>);
    });

    trackUx('guard.shown');
    expect(Object.keys(getUxMetrics())).toContain('guard.shown');

    await act(async () => {
      screen.getByRole('button', { name: 'sair' }).click();
    });

    await waitFor(() => expect(getUxMetrics()).toEqual({}));
  });

  it('limpa os KPIs de navegação quando a sessão encerra por evento', async () => {
    // Sem sessão inicial o teste não provaria a limpeza: é a passagem
    // autenticado -> sem sessão que precisa zerar os contadores.
    const mockSession = { user: { id: 'user-evento', email: 'evento@test.com' } };
    vi.mocked(supabase.auth.getSession).mockResolvedValue(
      { data: { session: mockSession } } as unknown as RespostaDeSessao,
    );

    await act(async () => {
      render(<AuthProvider><AuthConsumer /></AuthProvider>);
    });

    await waitFor(() => {
      expect(screen.getByTestId('authenticated').textContent).toBe('true');
    });

    trackUx('nav.scroll-restore');
    expect(Object.keys(getUxMetrics())).toContain('nav.scroll-restore');

    await act(async () => {
      const cb = (globalThis as any).__authCb;
      cb?.('SIGNED_OUT', null);
    });

    await waitFor(() => expect(getUxMetrics()).toEqual({}));
  });

  it('encerra a sessão local quando o vínculo foi revogado', async () => {
    const mockUser = { id: 'user-revoked', email: 'revoked@test.com' };
    const mockSession = { user: mockUser };
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: mockSession } } as any);
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: [{ active: false, reason: 'membership_revoked' }],
      error: null,
    } as any);

    // A revogação não passa pelo logout da interface, então é ela que precisa
    // limpar os contadores de navegação da sessão revogada.
    trackUx('guard.shown');

    await act(async () => {
      render(<AuthProvider><AuthConsumer /></AuthProvider>);
    });

    await waitFor(() => {
      expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    });
    expect(supabase.from).not.toHaveBeenCalledWith('user_roles');
    expect(getUxMetrics()).toEqual({});
  });

  it('encerra a sessão quando não consegue confirmar o vínculo (EXT-RECUP-01)', async () => {
    const mockUser = { id: 'user-indisponivel', email: 'indisponivel@test.com' };
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: { user: mockUser } } } as any);
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: null,
      error: { message: 'network error' },
    } as any);

    await act(async () => {
      render(<AuthProvider><AuthConsumer /></AuthProvider>);
    });

    // Fail-closed: sem prova do vínculo, a sessão local cai e o motivo fica
    // registrado para a tela de login explicar o que aconteceu.
    await waitFor(() => {
      expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    });
    expect(sessionStorage.getItem('sicoob_access_ended_reason')).toBe('access_state_unavailable');
  });
});
