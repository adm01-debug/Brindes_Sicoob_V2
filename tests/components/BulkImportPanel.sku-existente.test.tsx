/**
 * Tarefa 223 (item 3): importacao em massa avisa quais SKUs da planilha ja estao na base
 * local, porque o upsert atualiza o registro existente em vez de criar outro.
 *
 * O `BulkImportDialog` (components/admin/products) tambem chamava `checkExistingSkus`, mas
 * nunca foi renderizado por nenhuma tela; a importacao viva e esta, em
 * /admin/cadastros/produtos/novo?tab=bulk.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import * as XLSX from '@e965/xlsx';

const lib = vi.hoisted(() => ({
  existentes: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock('@/lib/local-products', async (original) => ({
  ...(await original<typeof import('@/lib/local-products')>()),
  listExistingLocalSkus: lib.existentes,
  upsertLocalProducts: lib.upsert,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useProductRegistration', async (original) => ({
  ...(await original<typeof import('@/hooks/useProductRegistration')>()),
  useProductRegistration: () => ({
    generateTemplate: vi.fn(),
    importProducts: vi.fn(async () => ({ succeeded: 2, failed: 0, updated: 1, errors: [] })),
    importProgress: null,
    loadReferenceData: vi.fn(),
  }),
}));

import { BulkImportPanel } from '@/components/product-registration/BulkImportPanel';

const HEADERS = ['name', 'sku', 'price'];

function planilha(linhas: unknown[][]) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([HEADERS, ...linhas]), 'p');
  const bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return { name: 'p.xlsx', arrayBuffer: async () => bytes } as unknown as File;
}

async function subir(linhas: unknown[][]) {
  const { container } = render(<BulkImportPanel />);
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  await act(async () => {
    Object.defineProperty(input, 'files', { value: [planilha(linhas)] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  return container;
}

beforeEach(() => {
  lib.existentes.mockReset();
  lib.upsert.mockReset();
  lib.upsert.mockResolvedValue({ saved: new Set(['CAN-1', 'CAN-2']), failed: new Map() });
});

describe('BulkImportPanel: SKU ja existente', () => {
  it('avisa na pre-visualizacao quais SKUs serao atualizados', async () => {
    lib.existentes.mockResolvedValue(new Set(['CAN-1']));
    await subir([['Caneca', 'CAN-1', 12], ['Prato', 'CAN-2', 20]]);

    expect(await screen.findByTestId('skus-ja-existentes')).toBeTruthy();
    expect(screen.getByTestId('skus-ja-existentes').textContent).toContain('serão atualizados');
    await waitFor(() => expect(lib.existentes).toHaveBeenCalledWith(['CAN-1', 'CAN-2']));
  });

  it('nao avisa nada quando nenhum SKU da planilha esta na base', async () => {
    lib.existentes.mockResolvedValue(new Set());
    await subir([['Caneca', 'CAN-9', 12]]);

    await waitFor(() => expect(lib.existentes).toHaveBeenCalled());
    expect(screen.queryByTestId('skus-ja-existentes')).toBeNull();
  });
});
