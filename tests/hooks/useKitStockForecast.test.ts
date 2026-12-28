import { describe, expect, it } from 'vitest';
import { calculateKitStockForecast, kitStockForecastQueryKey } from '@/hooks/useKitStockForecast';
import type { KitItem } from '@/lib/kit-builder';

function item(overrides: Partial<KitItem> = {}): KitItem {
  return {
    id: 'product-1', name: 'Garrafa', sku: 'GAR-1', imageUrl: null, price: 10,
    width: 1, height: 1, depth: 1, volume: 1, quantity: 1,
    ...overrides,
  };
}

describe('calculateKitStockForecast', () => {
  it('inclui a quantidade de cada item na chave de cache', () => {
    const lowQuantity = kitStockForecastQueryKey([item({ quantity: 1 })], 1);
    const highQuantity = kitStockForecastQueryKey([item({ quantity: 4 })], 1);

    expect(lowQuantity).not.toEqual(highQuantity);
  });

  it('confirma fechamento imediato somente quando o saldo canônico cobre toda a demanda', () => {
    const forecast = calculateKitStockForecast([item({ quantity: 2 })], 3, {
      products: [{ id: 'product-1', stock_quantity: 6 }], variants: [], sources: [],
    });

    expect(forecast).toMatchObject({ ready: true, idealClosingDate: null, hasCompleteReplenishmentForecast: true });
    expect(forecast.itemsAtRisk).toEqual([]);
  });

  it('agrega linhas repetidas e só libera uma data após a reposição cobrir o déficit inteiro', () => {
    const forecast = calculateKitStockForecast([item({ quantity: 2 }), item({ quantity: 1 })], 2, {
      products: [], variants: [{ id: 'variant-1', product_id: 'product-1', stock_quantity: 5 }],
      sources: [{
        variant_id: 'variant-1', next_date_1: '2099-01-10', next_quantity_1: 1,
        next_date_2: null, next_quantity_2: null, next_date_3: null, next_quantity_3: null,
      }],
    });

    expect(forecast).toMatchObject({ ready: false, idealClosingDate: '2099-01-13', hasCompleteReplenishmentForecast: true });
    expect(forecast.itemsAtRisk).toEqual([expect.objectContaining({ deficit: 1, nextEntryQty: 1, coveredByForecast: true })]);
  });

  it('não inventa data de fechamento quando as entradas futuras não cobrem a quantidade necessária', () => {
    const forecast = calculateKitStockForecast([item({ quantity: 10 })], 1, {
      products: [], variants: [{ id: 'variant-1', product_id: 'product-1', stock_quantity: 2 }],
      sources: [{
        variant_id: 'variant-1', next_date_1: '2099-02-10', next_quantity_1: 4,
        next_date_2: null, next_quantity_2: null, next_date_3: null, next_quantity_3: null,
      }],
    });

    expect(forecast).toMatchObject({ ready: false, idealClosingDate: null, hasCompleteReplenishmentForecast: false });
    expect(forecast.itemsAtRisk).toEqual([expect.objectContaining({ deficit: 8, coveredByForecast: false })]);
  });

  it('não usa entrada com data já vencida como cobertura do deficit (SIC-091)', () => {
    const forecast = calculateKitStockForecast([item({ quantity: 2 })], 2, {
      products: [], variants: [{ id: 'variant-1', product_id: 'product-1', stock_quantity: 3 }],
      sources: [{
        variant_id: 'variant-1', next_date_1: '2020-01-10', next_quantity_1: 10,
        next_date_2: null, next_quantity_2: null, next_date_3: null, next_quantity_3: null,
      }],
    }, '2026-12-11');

    expect(forecast).toMatchObject({ idealClosingDate: null, hasCompleteReplenishmentForecast: false });
    expect(forecast.itemsAtRisk).toEqual([expect.objectContaining({ deficit: 1, nextEntryDate: null, coveredByForecast: false })]);
  });

  it('considera a entrada futura e ignora a vencida na mesma variante (SIC-091)', () => {
    const forecast = calculateKitStockForecast([item({ quantity: 2 })], 2, {
      products: [], variants: [{ id: 'variant-1', product_id: 'product-1', stock_quantity: 3 }],
      sources: [{
        variant_id: 'variant-1', next_date_1: '2020-01-10', next_quantity_1: 50,
        next_date_2: '2099-03-10', next_quantity_2: 1, next_date_3: null, next_quantity_3: null,
      }],
    }, '2026-12-11');

    expect(forecast).toMatchObject({ idealClosingDate: '2099-03-13', hasCompleteReplenishmentForecast: true });
    expect(forecast.itemsAtRisk).toEqual([expect.objectContaining({ nextEntryDate: '2099-03-10', nextEntryQty: 1 })]);
  });

  it('respeita a variante escolhida e não usa estoque de outro SKU como cobertura', () => {
    const forecast = calculateKitStockForecast([item({ quantity: 2, selectedVariantId: 'variant-red' })], 1, {
      products: [{ id: 'product-1', stock_quantity: 10 }],
      variants: [
        { id: 'variant-red', product_id: 'product-1', stock_quantity: 1 },
        { id: 'variant-blue', product_id: 'product-1', stock_quantity: 9 },
      ],
      sources: [],
    });

    expect(forecast.itemsAtRisk).toEqual([expect.objectContaining({ deficit: 1, coveredByForecast: false })]);
  });

  // PLA-T065 — buffer é política do negócio, não constante escondida no código.
  describe('buffer configurável e incerteza declarada (PLA-T065)', () => {
    // item() já tem quantity 1: com kitQuantity 2 o necessário é 2, estoque 5 cobre
    // e a reposição de 1 unidade é o que falta — é essa entrada que libera a data.
    const cenario = {
      products: [] as { id: string; stock_quantity: number | null }[],
      variants: [{ id: 'variant-1', product_id: 'product-1', stock_quantity: 1 }],
      sources: [{
        variant_id: 'variant-1', next_date_1: '2099-01-10', next_quantity_1: 1,
        next_date_2: null, next_quantity_2: null, next_date_3: null, next_quantity_3: null,
      }],
    };

    it('mantém 3 dias de folga quando ninguém pede outro valor', () => {
      const forecast = calculateKitStockForecast([item({ quantity: 1 })], 2, cenario, '2026-12-11');

      expect(forecast.bufferDays).toBe(3);
      expect(forecast.idealClosingDate).toBe('2099-01-13');
    });

    it('desloca a data exatamente pelos dias pedidos', () => {
      const base = calculateKitStockForecast([item({ quantity: 1 })], 2, cenario, '2026-12-11');
      const comCinco = calculateKitStockForecast([item({ quantity: 1 })], 2, cenario, '2026-12-11', { bufferDays: 5 });

      expect(comCinco.bufferDays).toBe(5);
      expect(comCinco.idealClosingDate).toBe('2099-01-15');
      expect(comCinco.idealClosingDate).not.toBe(base.idealClosingDate);
    });

    it('afrouxar a folga não muda a data bruta de reposição — só a margem', () => {
      const forecast = calculateKitStockForecast([item({ quantity: 1 })], 2, cenario, '2026-12-11', { bufferDays: 0 });

      expect(forecast.idealClosingDate).toBe('2099-01-10');
      expect(forecast.itemsAtRisk).toEqual([expect.objectContaining({ nextEntryDate: '2099-01-10' })]);
    });

    it('ignora valor inválido de buffer em vez de gerar data inválida', () => {
      const forecast = calculateKitStockForecast([item({ quantity: 1 })], 2, cenario, '2026-12-11', { bufferDays: Number.NaN });

      expect(forecast.bufferDays).toBe(3);
      expect(forecast.idealClosingDate).toBe('2099-01-13');
    });

    it('continua descartando entrada vencida mesmo com buffer maior', () => {
      const forecast = calculateKitStockForecast([item({ quantity: 1 })], 2, {
        products: [], variants: [{ id: 'variant-1', product_id: 'product-1', stock_quantity: 3 }],
        sources: [{
          variant_id: 'variant-1', next_date_1: '2020-01-10', next_quantity_1: 10,
          next_date_2: null, next_quantity_2: null, next_date_3: null, next_quantity_3: null,
        }],
      }, '2026-12-11', { bufferDays: 10 });

      // estoque 3 cobre os 2 necessários: a entrada vencida não é usada e o
      // kit está pronto. Sob buffer 10 o resultado tem de ser o mesmo.
      expect(forecast.ready).toBe(true);
      expect(forecast.idealClosingDate).toBeNull();
      expect(forecast.incertezas).toEqual([]);
    });

    it('declara incerteza quando a reposição passa da folga e cala quando está dentro dela', () => {
      const cenarioCoberto = {
        products: [], variants: [{ id: 'variant-1', product_id: 'product-1', stock_quantity: 1 }],
        sources: [{
          variant_id: 'variant-1', next_date_1: '2026-12-13', next_quantity_1: 1,
          next_date_2: null, next_quantity_2: null, next_date_3: null, next_quantity_3: null,
        }],
      };
      const dentro = calculateKitStockForecast([item({ quantity: 1 })], 2, cenarioCoberto, '2026-12-11', { incertezaDias: 7 });
      const fora = calculateKitStockForecast([item({ quantity: 1 })], 2, cenario, '2026-12-11', { incertezaDias: 7 });

      expect(dentro.incertezas).toEqual([]);
      expect(fora.incertezas.join(' ')).toContain('Garrafa');
      expect(fora.incertezas.join(' ')).toContain('2099-01-10');
    });
  });
});
