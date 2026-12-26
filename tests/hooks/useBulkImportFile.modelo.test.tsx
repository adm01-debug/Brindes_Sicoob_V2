/**
 * O modelo que a própria tela baixa precisa importar: supplier_name/category_name
 * eram descartados no mapeamento e toda linha voltava "Fornecedor é obrigatório".
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { ChangeEvent } from 'react';
import * as XLSX from '@e965/xlsx';
import { useBulkImportFile } from '@/hooks/useBulkImportFile';
import { useProductImport } from '@/hooks/useProductRegistrationImport';

const lib = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock('@/lib/local-products', async (original) => ({
  ...(await original<typeof import('@/lib/local-products')>()),
  upsertLocalProducts: lib.upsert,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const referencia = {
  suppliers: [{ id: 'sup-1', name: 'Fornecedor ABC' }],
  categories: [{ id: 'cat-1', name: 'Canetas' }],
  techniques: [], tags: [], colors: [], materials: [], isLoading: false, error: null,
} as unknown as Parameters<typeof useProductImport>[0];

const HEADERS = ['name', 'sku', 'price', 'supplier_name', 'category_name', 'colors', 'materials', 'images'];

async function importar(linha: unknown[]) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([HEADERS, linha]), 'p');
  const bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const file = { name: 'p.xlsx', arrayBuffer: async () => bytes } as unknown as File;
  const arquivo = renderHook(() => useBulkImportFile());
  act(() => {
    arquivo.result.current.handleFileSelect({ target: { files: [file] } } as unknown as ChangeEvent<HTMLInputElement>);
  });
  await waitFor(() => expect(arquivo.result.current.step).toBe('preview'));
  const importador = renderHook(() => useProductImport(referencia));
  let saida: Awaited<ReturnType<typeof importador.result.current.importProducts>> | undefined;
  await act(async () => {
    saida = await importador.result.current.importProducts(arquivo.result.current.transformData());
  });
  return saida;
}

describe('importação pelo modelo da tela', () => {
  it('resolve fornecedor e categoria pelo nome e aceita SKU numérico da planilha', async () => {
    lib.upsert.mockResolvedValue({ saved: new Set(['12345']), failed: new Map() });
    const saida = await importar(['Caneta', 12345, 5.99, 'fornecedor abc', 'Canetas', 'Azul', 'Plástico', 'https://x/1.jpg']);
    expect(saida).toMatchObject({ succeeded: 1, failed: 0 });
    expect(lib.upsert.mock.calls.at(-1)?.[0]?.[0]).toMatchObject({
      sku: '12345', sale_price: 5.99, supplier_name: 'Fornecedor ABC', category_name: 'Canetas',
    });
  });

  it('recusa fornecedor que não existe no cadastro, dizendo qual', async () => {
    lib.upsert.mockResolvedValue({ saved: new Set(), failed: new Map() });
    const saida = await importar(['Caneta', 'C-1', 5.99, 'Outro', 'Canetas', 'Azul', 'Plástico', 'https://x/1.jpg']);
    expect(saida?.errors[0]?.errors).toEqual(['Fornecedor "Outro" não encontrado']);
  });
});
