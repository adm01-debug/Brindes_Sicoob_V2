/**
 * Catraca PLA-T067: o link de apresentacao tem de mostrar a composicao que o
 * vendedor enviou, nao o kit como ele esta hoje. O snapshot tambem e o payload
 * publico, entao custo e SKU nunca podem entrar nele.
 */
import { describe, expect, it } from 'vitest';
import {
  KIT_SHARE_SNAPSHOT_VERSION,
  buildKitShareSnapshot,
} from '@/lib/kit-builder/share-snapshot';

describe('buildKitShareSnapshot', () => {
  it('congela a composicao e o volume apresentados ao cliente', () => {
    const snapshot = buildKitShareSnapshot({
      name: 'Kit Boas-Vindas',
      kit_type: 'montado',
      kit_quantity: 120,
      volume_usage_percent: 62.5,
      box_data: { name: 'Caixa kraft', imageUrl: 'box.png', dimensions: { width: 30, height: 20 } },
      items_data: [
        { name: 'Caneca', quantity: 2, category: 'Casa', imageUrl: 'caneca.png' },
        { name: 'Caneta', quantity: 3, isOptional: true },
      ],
    });

    expect(snapshot.version).toBe(KIT_SHARE_SNAPSHOT_VERSION);
    expect(snapshot.kit).toEqual({
      name: 'Kit Boas-Vindas',
      kit_type: 'montado',
      kit_quantity: 120,
      volume_usage_percent: 62.5,
      box: { name: 'Caixa kraft', imageUrl: 'box.png', dimensions: { width: 30, height: 20 } },
      items: [
        {
          name: 'Caneca',
          quantity: 2,
          category: 'Casa',
          imageUrl: 'caneca.png',
          selectedColor: null,
          isOptional: false,
        },
        {
          name: 'Caneta',
          quantity: 3,
          category: null,
          imageUrl: null,
          selectedColor: null,
          isOptional: true,
        },
      ],
    });
  });

  it('nao leva custo, SKU nem id interno do item', () => {
    const snapshot = buildKitShareSnapshot({
      name: 'Kit',
      items_data: [
        { id: 'item-1', sku: 'SKU-123', name: 'Squeeze', quantity: 1, price: 12.4, cost: 7.9 },
      ],
    });

    const serialized = JSON.stringify(snapshot);
    expect(serialized).not.toContain('SKU-123');
    expect(serialized).not.toContain('item-1');
    expect(serialized).not.toContain('12.4');
    expect(serialized).not.toContain('7.9');
  });

  it('preserva a cor escolhida e aceita item incompleto sem quebrar', () => {
    const snapshot = buildKitShareSnapshot({
      name: 'Kit',
      items_data: [{ name: 'Camiseta', quantity: 2, selectedColor: { name: 'Azul', hex: '#0000FF' } }, null],
    });

    expect(snapshot.kit.items).toHaveLength(1);
    expect(snapshot.kit.items[0].selectedColor).toEqual({ name: 'Azul', hex: '#0000FF' });
  });

  it('aguenta kit sem itens, sem caixa e com campos nulos', () => {
    const snapshot = buildKitShareSnapshot({ name: null, items_data: null, box_data: null });

    expect(snapshot.kit.name).toBe('Kit');
    expect(snapshot.kit.items).toEqual([]);
    expect(snapshot.kit.box).toBeNull();
    expect(snapshot.kit.kit_type).toBeNull();
  });
});
