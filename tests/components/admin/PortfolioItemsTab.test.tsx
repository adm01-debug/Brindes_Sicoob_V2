/**
 * A aba Portfólio do CMS precisa distinguir "nenhum case cadastrado" de "a
 * leitura falhou", e o formulário precisa montar o payload exato que o banco
 * espera (campos vazios como null, ordem como inteiro, is_active booleano).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  usePortfolioItems: vi.fn(),
  refetch: vi.fn(),
  salvar: vi.fn(),
  excluir: vi.fn(),
  askConfirm: vi.fn(),
  logAdminAction: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), auth: { getUser: vi.fn() } },
}));
vi.mock('@/hooks/usePortfolioItems', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/usePortfolioItems')>();
  return { ...actual, usePortfolioItems: mocks.usePortfolioItems };
});
vi.mock('@/stores/useConfirmDialogStore', () => ({ askConfirm: mocks.askConfirm }));
vi.mock('@/utils/adminAudit', () => ({ logAdminAction: mocks.logAdminAction }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { PortfolioItemsTab } from '@/components/admin/cms/PortfolioItemsTab';

const CASE = {
  id: 'case-1',
  title: 'Kit de boas-vindas',
  description: 'Mochila, caneca e caderno',
  image_url: 'https://exemplo.test/kit.jpg',
  client_name: 'Sicoob Credicomin',
  category: 'Kits',
  link_url: null,
  sort_order: 1,
  is_active: true,
  created_at: '2026-03-01T12:00:00.000Z',
  updated_at: '2026-03-01T12:00:00.000Z',
};

function estado(parcial: Record<string, unknown>) {
  mocks.usePortfolioItems.mockReturnValue({
    items: [],
    isLoading: false,
    error: null,
    refetch: mocks.refetch,
    saveItem: { mutateAsync: mocks.salvar, isPending: false },
    deleteItem: { mutateAsync: mocks.excluir, isPending: false },
    ...parcial,
  });
}

describe('PortfolioItemsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.askConfirm.mockResolvedValue(true);
    mocks.salvar.mockResolvedValue(undefined);
    mocks.excluir.mockResolvedValue(undefined);
  });

  it('mostra o estado vazio quando não há case cadastrado', () => {
    estado({ items: [] });
    render(<PortfolioItemsTab />);
    expect(screen.getByText(/Nenhum case cadastrado/i)).toBeInTheDocument();
  });

  it('falha de leitura aparece como alerta com a mensagem do banco, não como lista vazia', () => {
    estado({ error: new Error('permission denied for table portfolio_items') });
    render(<PortfolioItemsTab />);
    const alerta = screen.getByRole('alert');
    expect(alerta).toHaveTextContent('permission denied for table portfolio_items');
    expect(screen.queryByText(/Nenhum case cadastrado/i)).not.toBeInTheDocument();
  });

  it('o botão de tentar de novo refaz a consulta', () => {
    estado({ error: new Error('timeout') });
    render(<PortfolioItemsTab />);
    fireEvent.click(screen.getByRole('button', { name: /Tentar de novo/i }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('lista o case com cliente, ordem e situação na vitrine', () => {
    estado({ items: [CASE] });
    render(<PortfolioItemsTab />);
    expect(screen.getByText('Kit de boas-vindas')).toBeInTheDocument();
    expect(screen.getByText('Sicoob Credicomin')).toBeInTheDocument();
    expect(screen.getByText('Na vitrine')).toBeInTheDocument();
    expect(screen.getByAltText('Kit de boas-vindas')).toHaveAttribute(
      'src',
      'https://exemplo.test/kit.jpg',
    );
  });

  it('case oculto aparece marcado como fora da vitrine', () => {
    estado({ items: [{ ...CASE, is_active: false }] });
    render(<PortfolioItemsTab />);
    expect(screen.getByText('Oculto')).toBeInTheDocument();
  });

  it('novo case envia campos vazios como null e a ordem como inteiro', async () => {
    estado({ items: [] });
    render(<PortfolioItemsTab />);
    fireEvent.click(screen.getByRole('button', { name: /Novo case/i }));

    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Camisetas evento' } });
    fireEvent.change(screen.getByLabelText('Ordem na vitrine'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar case/i }));

    await waitFor(() => expect(mocks.salvar).toHaveBeenCalledTimes(1));
    expect(mocks.salvar).toHaveBeenCalledWith({
      title: 'Camisetas evento',
      description: null,
      image_url: null,
      client_name: null,
      category: null,
      link_url: null,
      sort_order: 3,
      is_active: true,
    });
    expect(mocks.logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ event_type: 'CREATE', entity_type: 'portfolio_items' }),
    );
  });

  it('editar envia o id do case junto dos campos', async () => {
    estado({ items: [CASE] });
    render(<PortfolioItemsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar Kit de boas-vindas' }));

    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: 'Sicoob Norte' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar case/i }));

    await waitFor(() => expect(mocks.salvar).toHaveBeenCalledTimes(1));
    expect(mocks.salvar).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'case-1', client_name: 'Sicoob Norte', sort_order: 1 }),
    );
  });

  it('excluir pede confirmação antes de apagar', async () => {
    estado({ items: [CASE] });
    render(<PortfolioItemsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Kit de boas-vindas' }));

    await waitFor(() => expect(mocks.excluir).toHaveBeenCalledWith('case-1'));
    expect(mocks.askConfirm).toHaveBeenCalledTimes(1);
  });

  it('não apaga quando a confirmação é negada', async () => {
    mocks.askConfirm.mockResolvedValue(false);
    estado({ items: [CASE] });
    render(<PortfolioItemsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Kit de boas-vindas' }));

    await waitFor(() => expect(mocks.askConfirm).toHaveBeenCalledTimes(1));
    expect(mocks.excluir).not.toHaveBeenCalled();
  });
});
