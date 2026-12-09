/**
 * Card "Usuários de teste fixos" (/admin/qa/preflight): confirmação obrigatória
 * antes do seed, projeto visível, e estados vazio, carregando, erro e sucesso.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  runFixedUsersSeed: vi.fn(),
  url: { value: 'https://projetoqa123.supabase.co' },
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('@/lib/qa-seed', () => ({ runFixedUsersSeed: mocks.runFixedUsersSeed }));
vi.mock('@/integrations/supabase/client', () => ({
  get supabaseUrl() {
    return mocks.url.value;
  },
}));

import { FixedUsersSeedCard } from '@/pages/admin/qa/FixedUsersSeedCard';

function renderizar() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FixedUsersSeedCard />
    </QueryClientProvider>,
  );
}

const confirmar = () => {
  fireEvent.click(screen.getByRole('button', { name: /Recriar usuários de teste fixos/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Recriar' }));
};

describe('FixedUsersSeedCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.url.value = 'https://projetoqa123.supabase.co';
  });

  it('estado inicial: vazio, mostra o projeto e não chama a edge', () => {
    renderizar();
    expect(screen.getByText('Nunca executado nesta sessão.')).toBeInTheDocument();
    expect(screen.getByText('projetoqa123')).toBeInTheDocument();
    expect(mocks.runFixedUsersSeed).not.toHaveBeenCalled();
  });

  it('só executa depois da confirmação e mostra o relatório', async () => {
    mocks.runFixedUsersSeed.mockResolvedValue({
      recreated: ['pa@teste.com'],
      updated: [],
      orphans_removed: ['velho@teste.com'],
      failures: [],
    });
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /Recriar usuários de teste fixos/ }));
    expect(screen.getByText(/redefine a senha deles e remove contas órfãs/)).toBeInTheDocument();
    expect(mocks.runFixedUsersSeed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Recriar' }));
    expect(await screen.findByText('Último seed fixo')).toBeInTheDocument();
    expect(screen.getByText('pa@teste.com')).toBeInTheDocument();
    expect(screen.getByText('velho@teste.com')).toBeInTheDocument();
    expect(mocks.toast.success).toHaveBeenCalled();
  });

  it('enquanto roda, o botão fica desabilitado', async () => {
    mocks.runFixedUsersSeed.mockReturnValue(new Promise(() => undefined));
    renderizar();
    confirmar();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Recriar usuários de teste fixos/ })).toBeDisabled(),
    );
  });

  it('erro (ex.: senha não configurada) aparece como alerta e toast', async () => {
    mocks.runFixedUsersSeed.mockRejectedValue(new Error('Senha dos usuários de teste não configurada (SICOOB_TEST_USER_PASSWORD).'));
    renderizar();
    confirmar();
    expect(await screen.findByRole('alert')).toHaveTextContent('SICOOB_TEST_USER_PASSWORD');
    expect(mocks.toast.error).toHaveBeenCalled();
  });

  it('no projeto oficial avisa que é o banco de produção, no card e na confirmação', () => {
    mocks.url.value = 'https://cfmzkthhgliqelozlmwu.supabase.co';
    renderizar();
    expect(screen.getByText('banco oficial de produção')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Recriar usuários de teste fixos/ }));
    expect(screen.getByText(/\(banco oficial de produção\)/)).toBeInTheDocument();
  });
});
