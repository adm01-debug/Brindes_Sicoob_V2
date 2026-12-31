import { describe, expect, it } from 'vitest';

interface Vinculo { vendedor_user_id: string; pa_id: string }

/** Espelha a regra de `sic014_actor_is_carteira_of` no banco. */
function atorAtendePa(vinculos: Vinculo[], ator: string | null, paId: string | null): boolean {
  if (!ator || !paId) return false;
  return vinculos.some((v) => v.vendedor_user_id === ator && v.pa_id === paId);
}

describe('SIC-014 — carteira do vendedor', () => {
  const vinculos: Vinculo[] = [
    { vendedor_user_id: 'v1', pa_id: 'pa-a' },
    { vendedor_user_id: 'v1', pa_id: 'pa-b' },
    { vendedor_user_id: 'v2', pa_id: 'pa-c' },
  ];

  it('libera o PA atribuído ao vendedor', () => {
    expect(atorAtendePa(vinculos, 'v1', 'pa-b')).toBe(true);
  });

  it('nega PA que não está na carteira do vendedor', () => {
    expect(atorAtendePa(vinculos, 'v1', 'pa-c')).toBe(false);
  });

  it('nega sem ator ou sem PA', () => {
    expect(atorAtendePa(vinculos, null, 'pa-a')).toBe(false);
    expect(atorAtendePa(vinculos, 'v1', null)).toBe(false);
  });

  it('carteira vazia não libera nada', () => {
    expect(atorAtendePa([], 'v1', 'pa-a')).toBe(false);
  });

  it('conta PAs únicos somando pedidos próprios e carteira', () => {
    const pedidos = [{ pa_id: 'pa-a' }, { pa_id: 'pa-z' }, { pa_id: null }];
    const carteira = [{ pa_id: 'pa-a' }, { pa_id: 'pa-b' }];
    const ids = [...pedidos, ...carteira].map((l) => l.pa_id).filter((id): id is string => Boolean(id));
    expect(new Set(ids).size).toBe(3);
  });
});
