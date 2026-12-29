import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveLabel } from '@/components/admin/products/ProductFormFullscreen';
import { useProductFormDraft } from '@/components/admin/products/hooks/useProductFormDraft';
import { defaultFormValues, type ProductFormData } from '@/components/admin/products/ProductFormSchema';

const loaded: ProductFormData = {
  ...defaultFormValues,
  name: 'Caneta',
  sku: 'SKU-1',
  ncm_code: '96081000',
  ipi_rate: 3.25,
  country_of_origin: 'China',
};

/** Rascunho que a ficha gravava sozinha antes de o select trazer os campos fiscais. */
const staleDraft = () =>
  JSON.stringify({
    formData: { ...loaded, ncm_code: '', ipi_rate: null, country_of_origin: '' },
    images: [],
    stepIndex: 0,
    savedAt: Date.now(),
  });

function openForm(readOnly: boolean, productId?: string) {
  return renderHook(() => {
    const { setValue, watch } = useForm<ProductFormData>({ defaultValues: loaded });
    const formValues = watch();
    useProductFormDraft({
      productId, setValue, formValues, images: [], stepIndex: 0,
      setImages: () => {}, setStepIndex: () => {}, readOnly,
    });
    return formValues;
  });
}

describe('useProductFormDraft — ficha somente leitura', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('não restaura o rascunho antigo, apaga a chave e não grava de novo', () => {
    localStorage.setItem('product-draft-p1', staleDraft());

    const { result } = openForm(true, 'p1');
    act(() => { vi.advanceTimersByTime(2500); });

    expect(result.current).toMatchObject({ ncm_code: '96081000', ipi_rate: 3.25, country_of_origin: 'China' });
    expect(localStorage.getItem('product-draft-p1')).toBeNull();
  });

  it('preserva o rascunho de produto novo, compartilhado com o cadastro completo', () => {
    const draft = staleDraft();
    localStorage.setItem('product-draft-new', draft);

    const { result } = openForm(true);
    act(() => { vi.advanceTimersByTime(2500); });

    expect(result.current).toMatchObject({ ncm_code: '96081000' });
    expect(localStorage.getItem('product-draft-new')).toBe(draft);
  });

  it('continua restaurando quando a ficha aceita escrita', () => {
    localStorage.setItem('product-draft-p1', staleDraft());

    const { result } = openForm(false, 'p1');
    act(() => { vi.advanceTimersByTime(2500); });

    expect(result.current).toMatchObject({ ncm_code: '', ipi_rate: null, country_of_origin: '' });
    expect(localStorage.getItem('product-draft-p1')).not.toBeNull();
  });
});

describe('ProductFormFullscreen — rótulo do botão de salvar (EDG-05/PLC-47)', () => {
  it('bloqueia o salvamento deixando explícito que é somente leitura', () => {
    expect(saveLabel(false, false, true)).toBe('Somente leitura');
    expect(saveLabel(true, true, true)).toBe('Somente leitura');
  });

  it('mantém os rótulos originais quando o catálogo aceita escrita', () => {
    expect(saveLabel(false, true, false)).toBe('Criar produto');
    expect(saveLabel(true, true, false)).toBe('Salvar produto');
    expect(saveLabel(false, false, false)).toBe('Criar');
    expect(saveLabel(true, false, false)).toBe('Salvar');
  });
});