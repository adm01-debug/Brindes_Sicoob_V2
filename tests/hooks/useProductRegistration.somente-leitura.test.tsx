/**
 * PLC-47 / ADM-01: as tres entradas de cadastro de produto (formulario rapido,
 * catalogo completo e importacao em massa) passam por
 * `useProductRegistration.createProduct`, e o catalogo mestre e somente leitura
 * por contrato. Antes deste guarda, o hook criava o registro, subia as imagens e
 * gravava log de auditoria de um produto que o `external-db-bridge` ia recusar
 * com 403 — e na planilha isso acontecia linha a linha.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act } from '@testing-library/react';
import '../components/render-helpers';
import { renderHookWithProviders } from './_helpers/render-hook-providers';

const mocks = vi.hoisted(() => ({ logAction: vi.fn() }));

// O mock de `sonner` ja vem de render-helpers; usamos o mesmo objeto.
import { toast } from 'sonner';

vi.mock('@/hooks/admin/useAuditLog', () => ({
  useAuditLog: () => ({ logAction: mocks.logAction }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

const PRODUTO = {
  name: 'Caneca',
  sku: 'CAN-1',
  price: 20,
  supplier_id: 's1',
  category_id: 'c1',
  images: [{ url: 'https://exemplo/img.png', alt_text: 'Caneca', is_primary: true, image_type: 'main' }],
  colors: [],
  materials: [],
  stock: 10,
  is_active: true,
};

describe('useProductRegistration — catálogo somente leitura', () => {
  it('recusa o cadastro sem tocar no banco externo e explica o motivo', async () => {
    const { useProductRegistration } = await import('@/hooks/useProductRegistration');
    const { result } = renderHookWithProviders(() => useProductRegistration());

    let criado: unknown = 'nao-executou';
    await act(async () => {
      criado = await result.current.createProduct(PRODUTO as never);
    });

    expect(criado).toBeNull();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(toast.error).mock.calls[0]?.[0])).toContain('somente leitura');
    // Nada de "Registro criado com sucesso!" e nada de log de auditoria de um
    // produto que o bridge recusaria.
    expect(toast.success).not.toHaveBeenCalled();
    expect(mocks.logAction).not.toHaveBeenCalled();
  });

  it('não deixa o botão preso em "enviando" depois da recusa', async () => {
    const { useProductRegistration } = await import('@/hooks/useProductRegistration');
    const { result } = renderHookWithProviders(() => useProductRegistration());

    await act(async () => {
      await result.current.createProduct(PRODUTO as never);
    });

    expect(result.current.isSubmitting).toBe(false);
  });
});
