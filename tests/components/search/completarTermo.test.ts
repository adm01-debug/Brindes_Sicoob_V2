import { describe, expect, it } from 'vitest';
import { completarTermo } from '@/components/search/useGlobalSearch';

const produtos = [
  { id: 'p1', name: 'Caneca Porcelana', sku: 'CAN-01', category_name: null, view_count: 9 },
];

describe('sugestoes enquanto digita', () => {
  it('completa com o nome do produto real que aparece nas visualizacoes', () => {
    const sugestoes = completarTermo('can', ['canecas personalizadas'], [], produtos);
    const caneca = sugestoes.find((item) => item.term === 'Caneca Porcelana');

    expect(caneca?.hint).toBe('SKU CAN-01');
    expect(sugestoes.map((item) => item.term)).toContain('canecas personalizadas');
  });

  it('nao repete a mesma sugestao vinda de origens diferentes', () => {
    const sugestoes = completarTermo('caneca', ['Caneca'], [{ label: 'caneca' }], produtos);

    expect(sugestoes.map((item) => item.term.toLowerCase())).toEqual(['caneca', 'caneca porcelana']);
  });
});
