import { describe, expect, it } from 'vitest';
import { saveLabel } from '@/components/admin/products/ProductFormFullscreen';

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