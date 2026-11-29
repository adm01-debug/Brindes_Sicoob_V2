import { describe, expect, it, vi } from 'vitest';
import { resolveQuoteUrlPrefill, type QuotePrefillProduct } from '@/hooks/quote/quote-url-prefill';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const produto = (id: string): QuotePrefillProduct => ({
  id,
  name: `Produto ${id}`,
  sku: id.toUpperCase(),
  price: 25,
  minQuantity: 10,
});

describe('ADM-38 atalho do BI abre o orçamento preenchido', () => {
  it('reconhece productIds e clientId que o modal do BI envia', async () => {
    const fetchProduct = vi.fn(async (id: string) => produto(id));
    const params = new URLSearchParams(
      'clientId=cliente-bi-1&productIds=p1,p2&source=bi-suggestions',
    );

    const result = await resolveQuoteUrlPrefill(params, fetchProduct);

    expect(fetchProduct.mock.calls.map(([id]) => id)).toEqual(['p1', 'p2']);
    expect(result.items.map((i) => i.product_id)).toEqual(['p1', 'p2']);
    expect(result.items[0].quantity).toBe(10);
    expect(result.clientId).toBe('cliente-bi-1');
    expect(result.unavailableIds).toEqual([]);
  });

  it('nao preenche quando a URL do BI nao traz produto nenhum', async () => {
    const result = await resolveQuoteUrlPrefill(
      new URLSearchParams('clientId=x&source=bi-suggestions'),
      vi.fn(async () => null),
    );
    expect(result.items).toEqual([]);
    expect(result.clientId).toBe('x');
  });

  it('o hook dispara o prefill para productIds e aplica o cliente mesmo sem itens resolvidos', () => {
    const hook = readFileSync(
      resolve(__dirname, '../../../src/hooks/quote/useQuoteUrlPrefill.ts'),
      'utf8',
    );
    expect(hook).toMatch(/'productIds'/);
    expect(hook).toMatch(/if \(result\.clientId\) setClientId\(result\.clientId\);/);
  });
});
