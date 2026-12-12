import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const hook = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/hooks/useSellerBitrixMap', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useSellerBitrixMap')>('@/hooks/useSellerBitrixMap');
  return { ...real, useSellerBitrixMap: () => hook.value };
});
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { SellerBitrixMapPanel } from '@/components/admin/connections/SellerBitrixMapPanel';
import { parseSellerBitrixInput } from '@/hooks/useSellerBitrixMap';

const saveMutate = vi.fn();
const removeMutate = vi.fn();

function montar(list: Record<string, unknown>) {
  hook.value = {
    list: { isLoading: false, isError: false, data: [], refetch: vi.fn(), ...list },
    save: { mutate: saveMutate, isPending: false },
    remove: { mutate: removeMutate, isPending: false },
  };
  return render(<SellerBitrixMapPanel />);
}

beforeEach(() => vi.clearAllMocks());

describe('parseSellerBitrixInput', () => {
  it('normaliza e-mail e ID válidos, sem cor', () => {
    expect(parseSellerBitrixInput('  Novo@PromoBrindes.com.br ', ' 20001 ')).toEqual({
      value: { email: 'novo@promobrindes.com.br', bitrix_seller_id: 20001, color_hex: null },
    });
  });

  it('aceita cor hexadecimal válida', () => {
    expect(parseSellerBitrixInput('a@b.com', '5', ' #1E90FF ')).toEqual({
      value: { email: 'a@b.com', bitrix_seller_id: 5, color_hex: '#1E90FF' },
    });
  });

  it('recusa cor fora do formato hexadecimal', () => {
    expect(parseSellerBitrixInput('a@b.com', '5', 'azul')).toHaveProperty('error');
    expect(parseSellerBitrixInput('a@b.com', '5', '#FFF')).toHaveProperty('error');
  });

  it.each([['sem-arroba', '5'], ['a@b.com', '0'], ['a@b.com', '-3'], ['a@b.com', '1.5'], ['a@b.com', 'abc'], ['a@b.com', '']])(
    'recusa %s / %s',
    (email, id) => {
      expect(parseSellerBitrixInput(email, id)).toHaveProperty('error');
    },
  );
});

describe('SellerBitrixMapPanel', () => {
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

  it('lista, desativa e remove um vínculo', () => {
    montar({ data: [{ email: 'a@promobrindes.com.br', bitrix_seller_id: 8, ativo: true, color_hex: '#1E90FF', updated_at: '2026-12-09T00:00:00Z' }] });
    expect(screen.getByText('Bitrix #8')).toBeTruthy();
    expect(screen.getByTitle('#1E90FF')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: /a@promobrindes.com.br/ }));
    expect(saveMutate).toHaveBeenCalledWith({ email: 'a@promobrindes.com.br', bitrix_seller_id: 8, ativo: false });
    fireEvent.click(screen.getByRole('button', { name: 'Remover a@promobrindes.com.br' }));
    expect(removeMutate).toHaveBeenCalledWith('a@promobrindes.com.br');
  });

  it('vínculo sem cor mostra o indicador vazio', () => {
    montar({ data: [{ email: 'a@promobrindes.com.br', bitrix_seller_id: 8, ativo: true, color_hex: null, updated_at: '2026-12-09T00:00:00Z' }] });
    expect(screen.getByTitle('Sem cor')).toBeTruthy();
  });

  it('cadastro: valida antes de salvar e envia o vínculo normalizado', () => {
    montar({});
    fireEvent.change(screen.getByLabelText('E-mail do vendedor'), { target: { value: 'invalido' } });
    fireEvent.change(screen.getByLabelText('ID do responsável no Bitrix'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vínculo' }));
    expect(toast.error).toHaveBeenCalledWith('Informe um e-mail válido.');
    expect(saveMutate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('E-mail do vendedor'), { target: { value: 'Novo@PromoBrindes.com.br' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vínculo' }));
    expect(saveMutate).toHaveBeenCalledWith({ email: 'novo@promobrindes.com.br', bitrix_seller_id: 10, color_hex: null }, expect.any(Object));
  });

  it('cadastro: envia a cor quando informada', () => {
    montar({});
    fireEvent.change(screen.getByLabelText('E-mail do vendedor'), { target: { value: 'novo@promobrindes.com.br' } });
    fireEvent.change(screen.getByLabelText('ID do responsável no Bitrix'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Cor do vendedor no Bitrix (hexadecimal, opcional)'), { target: { value: '#AB12CD' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vínculo' }));
    expect(saveMutate).toHaveBeenCalledWith({ email: 'novo@promobrindes.com.br', bitrix_seller_id: 10, color_hex: '#AB12CD' }, expect.any(Object));
  });
});
