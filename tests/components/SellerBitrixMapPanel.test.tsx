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
  it('normaliza e-mail e ID válidos', () => {
    expect(parseSellerBitrixInput('  Novo@PromoBrindes.com.br ', ' 20001 ')).toEqual({
      value: { email: 'novo@promobrindes.com.br', bitrix_seller_id: 20001 },
    });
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
    montar({ data: [{ email: 'a@promobrindes.com.br', bitrix_seller_id: 8, ativo: true, updated_at: '2026-12-09T00:00:00Z' }] });
    expect(screen.getByText('Bitrix #8')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: /a@promobrindes.com.br/ }));
    expect(saveMutate).toHaveBeenCalledWith({ email: 'a@promobrindes.com.br', bitrix_seller_id: 8, ativo: false });
    fireEvent.click(screen.getByRole('button', { name: 'Remover a@promobrindes.com.br' }));
    expect(removeMutate).toHaveBeenCalledWith('a@promobrindes.com.br');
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
    expect(saveMutate).toHaveBeenCalledWith({ email: 'novo@promobrindes.com.br', bitrix_seller_id: 10 }, expect.any(Object));
  });
});
