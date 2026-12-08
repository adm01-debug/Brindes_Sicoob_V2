import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FREIGHT_TABLE,
  parseFreightTable,
  priceForWeight,
} from '@/hooks/useFreightTable';

describe('useFreightTable', () => {
  describe('priceForWeight', () => {
    it('cobra a faixa do limite inclusivo', () => {
      expect(priceForWeight(DEFAULT_FREIGHT_TABLE.sedex, 1)).toBe(22.5);
      expect(priceForWeight(DEFAULT_FREIGHT_TABLE.sedex, 1.01)).toBe(35);
    });

    it('acima do teto usa a última faixa', () => {
      expect(priceForWeight(DEFAULT_FREIGHT_TABLE.pac, 900)).toBe(95);
    });
  });

  describe('parseFreightTable', () => {
    it('sem configuração devolve a tabela interna (comportamento anterior ao PLB-09)', () => {
      expect(parseFreightTable(null).sedex[0].price).toBe(22.5);
      expect(parseFreightTable(undefined).transportadora.length).toBe(5);
    });

    it('aplica valores configurados e converte null em teto aberto', () => {
      const table = parseFreightTable({
        sedex: [
          { maxKg: 2, price: 30 },
          { maxKg: null, price: 200 },
        ],
      });
      expect(priceForWeight(table.sedex, 1.5)).toBe(30);
      expect(priceForWeight(table.sedex, 500)).toBe(200);
      // modalidade ausente continua na tabela interna
      expect(table.pac[0].price).toBe(15);
    });

    it('descarta modalidade inválida sem derrubar as outras', () => {
      const table = parseFreightTable({ pac: [{ maxKg: 1, price: 'grátis' }], transportadora: [] });
      expect(table.pac[0].price).toBe(15);
      expect(table.transportadora[0].price).toBe(18);
    });

    it('abre a última faixa quando nenhuma veio aberta (evita preço 0 acima do teto)', () => {
      const table = parseFreightTable({ pac: [{ maxKg: 1, price: 10 }, { maxKg: 5, price: 20 }] });
      expect(priceForWeight(table.pac, 100)).toBe(20);
    });
  });
});