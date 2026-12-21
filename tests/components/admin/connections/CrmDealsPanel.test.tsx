import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const hook = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
const removeMutate = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useCrmDeals', () => ({ useCrmDeals: () => hook.value }));

import { CrmDealsPanel } from '@/components/admin/connections/CrmDealsPanel';

const DEAL = {
  id: 'deal-1', quote_id: 'q-1', title: 'Kit Natal', company_name: 'Cooperativa X', value: 1234.5, currency: 'BRL',
  stage: 'em_negociacao', close_date: null, comments: null, seller_email: 'vendedor@promobrindes.com.br',
  seller_color: '#1E90FF', products: [], created_at: '2026-12-20T00:00:00Z', updated_at: '2026-12-20T00:00:00Z',
};

function montar(list: Record<string, unknown>) {
  hook.value = {
    list: { isLoading: false, isError: false, data: [], refetch: vi.fn(), ...list },
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
    remove: { mutate: removeMutate, isPending: false },
  };
  return render(<CrmDealsPanel />);
}

beforeEach(() => vi.clearAllMocks());

describe('CrmDealsPanel', () => {
  it('carregando: mostra esqueleto, sem estado vazio', () => {
    montar({ isLoading: true });
    expect(screen.queryByText('Nenhum negócio no CRM ainda.')).toBeNull();
  });

  it('erro: avisa e permite tentar de novo', () => {
    const refetch = vi.fn();
    montar({ isError: true, refetch });
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível carregar os negócios');
    fireEvent.click(screen.getByText('Tentar de novo'));
    expect(refetch).toHaveBeenCalled();
  });

  it('vazio: explica que negócios vêm da sincronização ou do cadastro manual', () => {
    montar({});
    expect(screen.getByText('Nenhum negócio no CRM ainda.')).toBeTruthy();
  });

  it('lista negócio com empresa, vendedor, valor, etapa e exclusão', () => {
    montar({ data: [DEAL] });
    expect(screen.getByText('Kit Natal')).toBeTruthy();
    expect(screen.getByText(/Cooperativa X · vendedor@promobrindes\.com\.br · orçamento vinculado/)).toBeTruthy();
    expect(screen.getByText(/1\.234,50/)).toBeTruthy();
    expect(screen.getByText('Em negociação')).toBeTruthy();
    expect(screen.getByTitle('Vendedor: vendedor@promobrindes.com.br')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Kit Natal' }));
    expect(removeMutate).toHaveBeenCalledWith('deal-1');
  });

  it('negócio sem empresa nem vendedor mostra os padrões', () => {
    montar({ data: [{ ...DEAL, company_name: null, seller_email: null, seller_color: null, quote_id: null, stage: 'ganho' }] });
    expect(screen.getByText('Sem empresa')).toBeTruthy();
    expect(screen.getByText('Ganho')).toBeTruthy();
  });

  it('novo negócio abre o diálogo de criação', async () => {
    montar({});
    fireEvent.click(screen.getByRole('button', { name: /Novo negócio/ }));
    await screen.findByText('Novo negócio no CRM');
  });

  it('editar abre o diálogo com o negócio selecionado', async () => {
    montar({ data: [DEAL] });
    fireEvent.click(screen.getByRole('button', { name: 'Editar Kit Natal' }));
    await screen.findByText('Editar negócio do CRM');
    await waitFor(() => expect(screen.getByLabelText('Título')).toHaveValue('Kit Natal'));
  });
});
