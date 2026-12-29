/**
 * Importação em massa grava na base local (decisão do dono, 24/12/2026): linha válida vai
 * para upsertLocalProducts, linha inválida não sai do navegador, e o resultado conta só o
 * que o banco confirmou (antes, a planilha anunciava sucesso sem gravar nada).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const lib = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock('@/lib/local-products', async (original) => ({
  ...(await original<typeof import('@/lib/local-products')>()),
  upsertLocalProducts: lib.upsert,
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { useProductImport } from '@/hooks/useProductRegistrationImport';

const referencia = {
  suppliers: [{ id: 'sup-1', name: 'Fornecedor ABC' }],
  categories: [{ id: 'cat-1', name: 'Canetas' }],
} as never;

const linhaValida = (sku: string) => ({
  name: 'Caneta', sku, price: '5.99', supplier_name: 'Fornecedor ABC', category_name: 'Canetas',
  colors: 'Azul', materials: 'Plástico', images: 'https://x/1.jpg',
});

beforeEach(() => {
  lib.upsert.mockReset();
  toast.success.mockReset();
  toast.error.mockReset();
});

describe('importação em massa → base local', () => {
  it('grava as linhas válidas e recusa as inválidas sem enviar', async () => {
    lib.upsert.mockResolvedValue({ saved: new Set(['CAN-1']), failed: new Map() });
    const { result } = renderHook(() => useProductImport(referencia));
    let saida: Awaited<ReturnType<typeof result.current.importProducts>> | undefined;
    await act(async () => {
      saida = await result.current.importProducts([linhaValida('CAN-1'), { name: '', sku: '', price: '' }]);
    });
    expect(lib.upsert).toHaveBeenCalledTimes(1);
    expect(lib.upsert.mock.calls[0]?.[0]).toHaveLength(1);
    expect(saida).toMatchObject({ succeeded: 1, failed: 1 });
    expect(saida?.errors[0]?.row).toBe(2);
    expect(toast.success).toHaveBeenCalledWith('1 produto(s) gravado(s) na base local');
  });

  it('conta como falha o que o banco não confirmou, com a mensagem dele', async () => {
    lib.upsert.mockResolvedValue({ saved: new Set(), failed: new Map([['CAN-1', 'row-level security']]) });
    const { result } = renderHook(() => useProductImport(referencia));
    let saida: Awaited<ReturnType<typeof result.current.importProducts>> | undefined;
    await act(async () => {
      saida = await result.current.importProducts([linhaValida('CAN-1')]);
    });
    expect(saida).toMatchObject({ succeeded: 0, failed: 1 });
    expect(saida?.errors[0]?.errors).toEqual(['row-level security']);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('recusa na própria linha o que a tabela recusaria (estoque inválido, mínimo 0, SKU longo)', async () => {
    lib.upsert.mockResolvedValue({ saved: new Set(), failed: new Map() });
    const { result } = renderHook(() => useProductImport(referencia));
    let saida: Awaited<ReturnType<typeof result.current.importProducts>> | undefined;
    await act(async () => {
      saida = await result.current.importProducts([
        { ...linhaValida('A'), stock: 'abc' },
        { ...linhaValida('B'), min_quantity: '0' },
        linhaValida('X'.repeat(51)),
      ]);
    });
    expect(lib.upsert.mock.calls[0]?.[0]).toHaveLength(0);
    expect(saida?.failed).toBe(3);
    expect(saida?.errors.map((e) => e.errors[0])).toEqual([
      'Estoque deve ser um número maior ou igual a 0',
      'Quantidade mínima deve ser um número maior ou igual a 1',
      'SKU com mais de 50 caracteres',
    ]);
  });

  it('SKU repetido grava só a última linha e aponta as anteriores', async () => {
    lib.upsert.mockResolvedValue({ saved: new Set(['CAN-1']), failed: new Map() });
    const { result } = renderHook(() => useProductImport(referencia));
    let saida: Awaited<ReturnType<typeof result.current.importProducts>> | undefined;
    await act(async () => {
      saida = await result.current.importProducts([linhaValida('CAN-1'), linhaValida('CAN-1')]);
    });
    expect(lib.upsert.mock.calls[0]?.[0]).toHaveLength(1);
    expect(saida).toMatchObject({ succeeded: 1, failed: 1 });
    expect(saida?.errors).toEqual([{ row: 1, errors: ['SKU repetido na planilha: vale a linha 2'] }]);
  });

  it('grava o nome do fornecedor e da categoria resolvidos pela planilha', async () => {
    lib.upsert.mockResolvedValue({ saved: new Set(['CAN-1']), failed: new Map() });
    const { result } = renderHook(() => useProductImport(referencia));
    await act(async () => {
      await result.current.importProducts([linhaValida('CAN-1')]);
    });
    expect(lib.upsert.mock.calls[0]?.[0]?.[0]).toMatchObject({ supplier_name: 'Fornecedor ABC', category_name: 'Canetas' });
  });

  it('entende número como se digita no Brasil, sem cortar centavos nem milhar', async () => {
    lib.upsert.mockResolvedValue({ saved: new Set(), failed: new Map() });
    const { result } = renderHook(() => useProductImport(referencia));
    await act(async () => {
      await result.current.importProducts([
        { ...linhaValida('BR'), price: 'R$ 1.234,56', cost_price: '12,50', stock: '1.000', min_quantity: '50', weight_grams: '0,500' },
        { ...linhaValida('US'), price: '5.99', cost_price: '2.50', stock: '1000', weight_grams: '15' },
      ]);
    });
    const [br, us] = lib.upsert.mock.calls[0]?.[0] ?? [];
    expect(br).toMatchObject({ sale_price: 1234.56, cost_price: 12.5, stock_quantity: 1000, min_quantity: 50, weight_grams: 0.5 });
    expect(us).toMatchObject({ sale_price: 5.99, cost_price: 2.5, stock_quantity: 1000, weight_grams: 15 });
  });

  it('recusa a linha em vez de adivinhar um número mal escrito', async () => {
    lib.upsert.mockResolvedValue({ saved: new Set(), failed: new Map() });
    const { result } = renderHook(() => useProductImport(referencia));
    let saida: Awaited<ReturnType<typeof result.current.importProducts>> | undefined;
    await act(async () => {
      saida = await result.current.importProducts([{ ...linhaValida('R'), price: '12abc' }]);
    });
    expect(saida?.errors[0]?.errors).toContain('Preço deve ser um número maior que zero');
  });
});
