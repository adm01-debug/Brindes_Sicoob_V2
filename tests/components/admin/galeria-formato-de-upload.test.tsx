/** EDG-34: a galeria grava direto no storage; o formato que a policy recusa é barrado antes, com motivo. */
import { readFileSync } from 'node:fs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ChangeEvent, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

const upload = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() }, storage: { from: () => ({ upload }) } },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: toastError, warning: vi.fn() } }));

import { UPLOAD_EXTENSIONS } from '@/components/admin/products/image-gallery/types';
import { useProductImageGallery } from '@/components/admin/products/image-gallery/useProductImageGallery';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('galeria de produto: formatos do upload direto', () => {
  it('explica o formato recusado e não chama o storage', async () => {
    const { result } = renderHook(
      () => useProductImageGallery({ images: [], onChange: vi.fn(), folder: 'products' }),
      { wrapper },
    );
    const file = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' });

    await act(() =>
      result.current.handleFilesChange({
        target: { files: [file] },
      } as unknown as ChangeEvent<HTMLInputElement>),
    );

    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining('"logo.svg" tem formato não aceito. Use: jpg,'),
    );
    expect(upload).not.toHaveBeenCalled();
  });

  it('usa a mesma lista de extensões da policy', () => {
    const sql = readFileSync(
      'supabase/migrations/20261226132000_edg34_upload_direto_no_storage_so_imagem.sql',
      'utf8',
    );
    const policy = sql.split('CREATE POLICY "Users can upload own personalization images"')[1];
    const lista = policy?.match(/IN \(([^)]+)\)/)?.[1]?.match(/\w+/g);
    expect(lista).toEqual(UPLOAD_EXTENSIONS);
  });
});
