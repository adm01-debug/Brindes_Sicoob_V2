import { describe, it, expect } from 'vitest';
import { productFormSchema } from '@/components/admin/products/ProductFormSchema';

/**
 * Fuzz Testing — resiliência dos validadores REAIS do sistema.
 *
 * Antes este arquivo definia validadores próprios (`validators.stringField`…)
 * e testava a si mesmo: passava mesmo se o schema real de produto quebrasse.
 * Agora cada caso passa pelo `productFormSchema` usado pelo formulário de
 * cadastro de produto.
 */

const basePayload = {
  sku: 'SKU-FUZZ-001',
  name: 'Produto de teste',
  supplier_id: 'fornecedor-uuid',
};

const validar = (patch: Record<string, unknown>) =>
  productFormSchema.safeParse({ ...basePayload, ...patch });

describe('Fuzz Testing — productFormSchema', () => {
  describe('Campos de texto', () => {
    it('rejeita string gigante no nome', () => {
      const r = validar({ name: 'B'.repeat(100_000) });
      expect(r.success).toBe(false);
    });

    it('preserva unicode e emojis no nome', () => {
      const r = validar({ name: '  🚀 汉字 🧪  ' });
      expect(r.success).toBe(true);
      if (r.success) expect(r.data.name).toBe('🚀 汉字 🧪');
    });

    it('aceita caracteres de controle como texto (sem crash)', () => {
      const r = validar({ name: 'a\x00\x01\x02\x1Fb' });
      expect(typeof r.success).toBe('boolean');
    });

    it('rejeita nome vazio ou só espaços', () => {
      expect(validar({ name: '   ' }).success).toBe(false);
      expect(validar({ name: '' }).success).toBe(false);
    });
  });

  describe('Cargas de ataque como texto', () => {
    const payloads = [
      '<script>alert(1)</script>',
      "admin' OR 1=1 --",
      '../../etc/passwd',
      '{{7*7}}',
      '${process.env.DB_PASSWORD}',
      '\u0000',
      '{}',
      '[]',
    ];

    payloads.forEach((payload) => {
      it(`não quebra com payload: ${payload.slice(0, 20)}`, () => {
        const r = validar({ name: payload, description: payload });
        expect(typeof r.success).toBe('boolean');
        if (r.success) expect(typeof r.data.name).toBe('string');
      });
    });
  });

  describe('Campos numéricos', () => {
    it('rejeita NaN, Infinity e preço negativo', () => {
      expect(validar({ sale_price: Number.NaN }).success).toBe(false);
      expect(validar({ sale_price: Number.POSITIVE_INFINITY }).success).toBe(false);
      expect(validar({ sale_price: -1 }).success).toBe(false);
    });

    it('converte string numérica de formulário HTML', () => {
      const r = validar({ sale_price: '19.90' });
      expect(r.success).toBe(true);
      if (r.success) expect(r.data.sale_price).toBe(19.9);
    });

    it('rejeita quantidade fracionária de estoque', () => {
      expect(validar({ stock_quantity: 1.5 }).success).toBe(false);
      expect(validar({ min_quantity: 0 }).success).toBe(false);
    });
  });

  describe('Payloads estruturais inválidos', () => {
    it('rejeita objeto no lugar de string', () => {
      const circular: Record<string, unknown> = {};
      circular.self = circular;
      expect(validar({ description: circular }).success).toBe(false);
      expect(validar({ name: { nested: true } }).success).toBe(false);
    });

    it('rejeita campos obrigatórios ausentes', () => {
      const r = productFormSchema.safeParse({ name: 'Só nome' });
      expect(r.success).toBe(false);
    });

    it('aplica defaults de estoque e unidade quando ausentes', () => {
      const r = validar({});
      expect(r.success).toBe(true);
      if (r.success) {
        expect(r.data.stock_unit).toBe('un');
        expect(r.data.min_quantity).toBe(1);
      }
    });
  });
});
