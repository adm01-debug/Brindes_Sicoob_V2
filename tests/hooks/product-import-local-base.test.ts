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
});
