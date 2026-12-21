import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/useCrmDeals', () => ({
  useCrmDeals: () => ({
    list: { data: [], isLoading: false, isError: false, refetch: vi.fn() },
    create: { mutate: mocks.create, isPending: false },
    update: { mutate: mocks.update, isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
  }),
}));

import { CrmDealDialog } from '@/components/admin/connections/CrmDealDialog';
import { buildCrmDealPayload, dealToForm, EMPTY_CRM_DEAL_FORM } from '@/components/admin/connections/crmDealForm';

const DEAL = {
  id: 'deal-1', quote_id: 'q-1', title: 'Kit Natal', company_name: 'Cooperativa X', value: 1234.5, currency: 'BRL',
  stage: 'em_negociacao', close_date: '2026-12-31', comments: 'urgente', seller_email: 'a@promobrindes.com.br',
  seller_color: '#1E90FF', products: [], created_at: '2026-12-20T00:00:00Z', updated_at: '2026-12-20T00:00:00Z',
};

function succeedOnMutate(mock: ReturnType<typeof vi.fn>) {
  mock.mockImplementation((_payload, options?: { onSuccess?: () => void }) => options?.onSuccess?.());
}

beforeEach(() => vi.clearAllMocks());

describe('formulário do negócio do CRM', () => {
  it('criar exige título e converte o valor em formato brasileiro', () => {
    expect(buildCrmDealPayload('create', EMPTY_CRM_DEAL_FORM).error).toMatch(/título/);
    const { payload } = buildCrmDealPayload('create', {
      ...EMPTY_CRM_DEAL_FORM, title: ' Kit Natal ', value: '1.234,50', currency: 'brl', stage: 'ganho', closeDate: '2026-12-31',
      companyName: ' Cooperativa X ', comments: ' urgente ',
    });
    expect(payload).toEqual({
      title: 'Kit Natal', value: 1234.5, currency: 'BRL', stage: 'ganho', close_date: '2026-12-31',
      company_name: 'Cooperativa X', comments: 'urgente',
    });
  });

  it('editar exige o id do negócio', () => {
    expect(buildCrmDealPayload('edit', EMPTY_CRM_DEAL_FORM).error).toMatch(/Negócio não identificado/);
    expect(buildCrmDealPayload('edit', { ...EMPTY_CRM_DEAL_FORM, id: 'deal-1', title: 'X' }).payload?.value).toBe(0);
  });

  it('recusa valor negativo, moeda fora do padrão e título longo demais', () => {
    expect(buildCrmDealPayload('create', { ...EMPTY_CRM_DEAL_FORM, title: 'x', value: '-1' }).error).toMatch(/maior ou igual a zero/);
    expect(buildCrmDealPayload('create', { ...EMPTY_CRM_DEAL_FORM, title: 'x', currency: 'REAL' }).error).toMatch(/3 letras/);
    expect(buildCrmDealPayload('create', { ...EMPTY_CRM_DEAL_FORM, title: 'x'.repeat(201) }).error).toMatch(/200 caracteres/);
  });

  it('etapa desconhecida vira "novo" e campos opcionais vazios viram null', () => {
    const { payload } = buildCrmDealPayload('create', {
      ...EMPTY_CRM_DEAL_FORM, title: 'X', stage: 'invalida' as never, companyName: '  ', comments: '',
    });
    expect(payload).toMatchObject({ stage: 'novo', company_name: null, comments: null, close_date: null });
  });

  it('dealToForm preenche o formulário a partir do negócio salvo', () => {
    const form = dealToForm(DEAL);
    expect(form).toMatchObject({ id: 'deal-1', title: 'Kit Natal', value: '1234,50', currency: 'BRL', stage: 'em_negociacao', closeDate: '2026-12-31' });
    expect(dealToForm({ ...DEAL, stage: 'desconhecida', currency: '' }).stage).toBe('novo');
    expect(dealToForm({ ...DEAL, currency: '' }).currency).toBe('BRL');
  });
});

describe('CrmDealDialog', () => {
  it('cria o negócio com o payload validado e fecha no sucesso', () => {
    succeedOnMutate(mocks.create);
    const onOpenChange = vi.fn();
    render(<CrmDealDialog open onOpenChange={onOpenChange} />);
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Kit Natal' } });
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '1.234,50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar negócio' }));
    expect(mocks.create).toHaveBeenCalledWith(
      { title: 'Kit Natal', value: 1234.5, currency: 'BRL', stage: 'novo', close_date: null, company_name: null, comments: null },
      expect.any(Object),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('sem título mostra o erro no diálogo e não salva', () => {
    const onOpenChange = vi.fn();
    render(<CrmDealDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Criar negócio' }));
    expect(screen.getByRole('alert').textContent).toBe('Informe o título do negócio.');
    expect(mocks.create).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('edita um negócio existente com os campos preenchidos', () => {
    succeedOnMutate(mocks.update);
    const onOpenChange = vi.fn();
    render(<CrmDealDialog open deal={DEAL} onOpenChange={onOpenChange} />);
    expect(screen.getByText('Editar negócio do CRM')).toBeTruthy();
    expect(screen.getByLabelText('Título')).toHaveValue('Kit Natal');
    expect(screen.getByLabelText('Valor')).toHaveValue('1234,50');
    fireEvent.change(screen.getByLabelText('Etapa'), { target: { value: 'ganho' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(mocks.update).toHaveBeenCalledWith(
      {
        id: 'deal-1',
        payload: {
          title: 'Kit Natal', value: 1234.5, currency: 'BRL', stage: 'ganho', close_date: '2026-12-31',
          company_name: 'Cooperativa X', comments: 'urgente',
        },
      },
      expect.any(Object),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
