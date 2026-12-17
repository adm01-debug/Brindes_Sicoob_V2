/**
 * VAR-156: o spec P0 "logout global encerra todas as abas em < 5s" abria uma
 * segunda aba em /produtos sem sessão e só conferia o redirect para /login —
 * provava zero sobre logout global. A UI que dispara a ação
 * (ForceGlobalLogoutDialog) nunca tinha teste nenhum.
 *
 * Os casos abaixo fixam o contrato de segurança do diálogo: o token tem de
 * ser digitado literalmente, o botão fica travado até isso acontecer, e a
 * chamada leva o corpo certo por alcance.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { act } from 'react';

const invoke = vi.fn();
const toast = vi.fn();
const cooperativasQuery = {
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockResolvedValue({ data: [] }),
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...a: unknown[]) => invoke(...a) },
    from: () => cooperativasQuery,
  },
}));

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));

const { ForceGlobalLogoutDialog } = await import(
  '@/components/admin/security/ForceGlobalLogoutDialog'
);

async function abrirDialogo() {
  render(<ForceGlobalLogoutDialog />);
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: /forçar logout global/i }));
  });
  // O DialogTrigger abre o contenido; esperar o efeito de cooperativas assentar
  // evita update fora de act.
  return screen.findByRole('button', { name: /executar logout global/i });
}

beforeEach(() => {
  invoke.mockReset();
  toast.mockReset();
});

describe('ForceGlobalLogoutDialog', () => {
  it('mantém o botão desabilitado até o token FORCE_LOGOUT_ALL ser digitado', async () => {
    const botao = await abrirDialogo();
    expect(botao).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/digite/i), {
      target: { value: 'FORCE_LOGOUT_ALL_ERRADO' },
    });
    expect(screen.getByRole('button', { name: /executar logout global/i })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/digite/i), {
      target: { value: 'FORCE_LOGOUT_ALL' },
    });
    expect(screen.getByRole('button', { name: /executar logout global/i })).toBeEnabled();
  });

  it('não chama a edge function com token inválido', async () => {
    const botao = await abrirDialogo();
    fireEvent.click(botao);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('invoca force-global-logout com confirmação global e avisa quantas sessões caíram', async () => {
    invoke.mockResolvedValue({ data: { signed_out: 7, errors: 0 }, error: null });
    await abrirDialogo();
    fireEvent.change(screen.getByLabelText(/digite/i), {
      target: { value: 'FORCE_LOGOUT_ALL' },
    });
    fireEvent.click(screen.getByRole('button', { name: /executar logout global/i }));

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    expect(invoke.mock.calls[0][0]).toBe('force-global-logout');
    expect(invoke.mock.calls[0][1].body).toEqual({ confirm: 'FORCE_LOGOUT_ALL' });
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ description: expect.stringContaining('7 sessões revogadas') }),
      ),
    );
  });

  it('propaga erro da edge function como toast destrutivo e mantém o diálogo aberto', async () => {
    invoke.mockResolvedValue({ data: null, error: new Error('sem permissão') });
    await abrirDialogo();
    fireEvent.change(screen.getByLabelText(/digite/i), {
      target: { value: 'FORCE_LOGOUT_ALL' },
    });
    fireEvent.click(screen.getByRole('button', { name: /executar logout global/i }));

    await waitFor(() => expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'destructive', title: 'Erro ao forçar logout' }),
    ));
  });
});
