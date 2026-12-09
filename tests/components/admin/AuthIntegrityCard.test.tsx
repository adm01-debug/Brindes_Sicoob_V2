import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke } } }));

import { AuthIntegrityCard } from '@/components/admin/qa/AuthIntegrityCard';

function renderCard() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthIntegrityCard />
    </QueryClientProvider>,
  );
}

const campo = () => screen.getByLabelText('E-mails de teste, um por linha') as HTMLTextAreaElement;

describe('AuthIntegrityCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('vem pré-preenchido com as contas do seed QA', () => {
    renderCard();
    expect(campo().value).toContain('qa+gerente@sicoob.test');
    expect(campo().value.split('\n')).toHaveLength(4);
  });

  it('vazio: avisa e não chama a edge', async () => {
    renderCard();
    fireEvent.change(campo(), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /verificar login/i }));
    expect(await screen.findByText('Informe ao menos um e-mail.')).toBeTruthy();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('carregando: desabilita o botão enquanto a edge responde', async () => {
    let liberar: (v: unknown) => void = () => {};
    mocks.invoke.mockReturnValue(new Promise((r) => (liberar = r)));
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: /verificar login/i }));
    await waitFor(() => expect((screen.getByRole('button', { name: /verificar login/i }) as HTMLButtonElement).disabled).toBe(true));
    liberar({ data: {}, error: null });
    await waitFor(() => expect((screen.getByRole('button', { name: /verificar login/i }) as HTMLButtonElement).disabled).toBe(false));
  });

  it('mostra válido, inexistente e órfão com a dica de correção', async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        'qa+gerente@sicoob.test': { isValid: true },
        'qa+gestor@sicoob.test': { isValid: false, reason: 'Inexistente' },
        'qa+vendedor@sicoob.test': { isValid: false, reason: 'Órfão (sem identidades)' },
      },
      error: null,
    });
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: /verificar login/i }));
    expect(await screen.findByText('Válido')).toBeTruthy();
    expect(screen.getByText('Inexistente')).toBeTruthy();
    expect(screen.getByText('Órfão (sem identidades)')).toBeTruthy();
    expect(screen.getByText(/recrie a conta em \/admin\/usuarios/)).toBeTruthy();
  });

  it('erro: mostra alerta e permite tentar de novo', async () => {
    mocks.invoke.mockResolvedValueOnce({ data: null, error: new Error('rede') });
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: /verificar login/i }));
    expect((await screen.findAllByText('Falha no diagnóstico de autenticação')).length).toBeGreaterThan(0);
    mocks.invoke.mockResolvedValueOnce({ data: { 'qa+admin@sicoob.test': { isValid: true } }, error: null });
    fireEvent.click(screen.getByRole('button', { name: /tentar de novo/i }));
    expect(await screen.findByText('Válido')).toBeTruthy();
    expect(mocks.invoke).toHaveBeenCalledTimes(2);
  });
});
