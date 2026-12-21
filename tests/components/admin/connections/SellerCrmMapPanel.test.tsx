import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const hook = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/hooks/useSellerCrmMap', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useSellerCrmMap')>('@/hooks/useSellerCrmMap');
  return { ...real, useSellerCrmMap: () => hook.value };
});
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { SellerCrmMapPanel } from '@/components/admin/connections/SellerCrmMapPanel';
import { parseSellerCrmInput } from '@/hooks/useSellerCrmMap';

const saveMutate = vi.fn();
const removeMutate = vi.fn();

function montar(list: Record<string, unknown>) {
  hook.value = {
    list: { isLoading: false, isError: false, data: [], refetch: vi.fn(), ...list },
    save: { mutate: saveMutate, isPending: false },
    remove: { mutate: removeMutate, isPending: false },
  };
  return render(<SellerCrmMapPanel />);
}

const LINK = {
  email: 'a@promobrindes.com.br',
  legacy_bitrix_seller_id: 8,
  user_id: 'u-1',
  ativo: true,
  color_hex: '#1E90FF',
  updated_at: '2026-12-09T00:00:00Z',
};

beforeEach(() => vi.clearAllMocks());

describe('parseSellerCrmInput', () => {
  it('normaliza e-mail em minúsculas, sem cor', () => {
    expect(parseSellerCrmInput('  Novo@PromoBrindes.com.br ')).toEqual({
      value: { email: 'novo@promobrindes.com.br', color_hex: null },
    });
  });

  it('normaliza a cor hexadecimal em maiúsculas', () => {
    expect(parseSellerCrmInput('a@b.com', ' #1e90ff ')).toEqual({
      value: { email: 'a@b.com', color_hex: '#1E90FF' },
    });
  });

  it('recusa e-mail inválido e cor fora do formato hexadecimal', () => {
    expect(parseSellerCrmInput('sem-arroba')).toHaveProperty('error');
    expect(parseSellerCrmInput('a@b.com', 'azul')).toHaveProperty('error');
    expect(parseSellerCrmInput('a@b.com', '#FFF')).toHaveProperty('error');
  });
});

describe('SellerCrmMapPanel', () => {
  it('carregando: mostra esqueleto, sem lista nem vazio', () => {
    montar({ isLoading: true });
    expect(screen.queryByText(/Nenhum vínculo/)).toBeNull();
  });

  it('erro: avisa e permite tentar de novo', () => {
    const refetch = vi.fn();
    montar({ isError: true, refetch });
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível carregar os vínculos');
    fireEvent.click(screen.getByText('Tentar de novo'));
    expect(refetch).toHaveBeenCalled();
  });

  it('vazio: explica que o orçamento entra no CRM sem responsável', () => {
    montar({});
    expect(screen.getByText(/Orçamentos entram no CRM sem responsável/)).toBeTruthy();
  });

  it('lista vínculo com usuário resolvido, cor, desativa e remove', () => {
    montar({ data: [LINK] });
    expect(screen.getByText('Usuário vinculado')).toBeTruthy();
    expect(screen.getByTitle('#1E90FF')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: /a@promobrindes.com.br/ }));
    expect(saveMutate).toHaveBeenCalledWith({ email: 'a@promobrindes.com.br', color_hex: '#1E90FF', ativo: false });
    fireEvent.click(screen.getByRole('button', { name: 'Remover a@promobrindes.com.br' }));
    expect(removeMutate).toHaveBeenCalledWith('a@promobrindes.com.br');
  });

  it('e-mail sem usuário cadastrado e vínculo sem cor', () => {
    montar({ data: [{ ...LINK, user_id: null, color_hex: null }] });
    expect(screen.getByText('Sem usuário (e-mail não cadastrado)')).toBeTruthy();
    expect(screen.getByTitle('Sem cor')).toBeTruthy();
  });

  it('cadastro: valida antes de salvar e envia o e-mail normalizado', () => {
    montar({});
    fireEvent.change(screen.getByLabelText('E-mail do vendedor'), { target: { value: 'invalido' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vínculo' }));
    expect(toast.error).toHaveBeenCalledWith('Informe um e-mail válido.');
    expect(saveMutate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('E-mail do vendedor'), { target: { value: 'Novo@PromoBrindes.com.br' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vínculo' }));
    expect(saveMutate).toHaveBeenCalledWith({ email: 'novo@promobrindes.com.br', color_hex: null }, expect.any(Object));
  });

  it('cadastro: envia a cor quando informada', () => {
    montar({});
    fireEvent.change(screen.getByLabelText('E-mail do vendedor'), { target: { value: 'novo@promobrindes.com.br' } });
    fireEvent.change(screen.getByLabelText('Cor do vendedor no CRM (hexadecimal, opcional)'), { target: { value: '#ab12cd' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vínculo' }));
    expect(saveMutate).toHaveBeenCalledWith({ email: 'novo@promobrindes.com.br', color_hex: '#AB12CD' }, expect.any(Object));
  });
});
