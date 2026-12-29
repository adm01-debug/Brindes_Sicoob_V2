/**
 * Tests for produto helpers usados por useProducts.
 *
 * QA-02: antes este arquivo republicava detectColorGroup/parseMaterials e testava
 * as cópias. Agora importa os módulos reais de `src/`.
 */
import { describe, it, expect } from 'vitest';
import { findKnownHex } from '@/hooks/useProducts';
import { detectColorGroup } from '@/utils/product-colors';
import { parseMaterials } from '@/utils/product-mapper';

describe('findKnownHex', () => {
  it('finds exact match', () => {
    expect(findKnownHex('preto')).toBe('#000000');
    expect(findKnownHex('branco')).toBe('#FFFFFF');
    expect(findKnownHex('azul royal')).toBe('#4169E1');
  });

  it('is case insensitive', () => {
    expect(findKnownHex('PRETO')).toBe('#000000');
    expect(findKnownHex('Azul Royal')).toBe('#4169E1');
  });

  it('handles accents (NFD normalization)', () => {
    expect(findKnownHex('fúcsia')).toBe('#FF00FF');
  });

  it('finds partial match', () => {
    // "azul marinho escuro" matches "azul" first in iteration order
    const result = findKnownHex('azul marinho escuro');
    expect(result).not.toBeNull();
    expect(result!.startsWith('#')).toBe(true);
  });

  it('returns null for unknown colors', () => {
    expect(findKnownHex('xyzcolor')).toBeNull();
    expect(findKnownHex('')).toBeNull();
  });
});

describe('detectColorGroup', () => {
  it('detects standard color groups', () => {
    expect(detectColorGroup('Azul Marinho')).toBe('Azul');
    expect(detectColorGroup('verde limão')).toBe('Verde');
    expect(detectColorGroup('Rosa Flamingo')).toBe('Rosa');
    expect(detectColorGroup('preto fosco')).toBe('Preto');
    expect(detectColorGroup('transparente')).toBe('Transparente');
  });

  it('detects English keywords', () => {
    expect(detectColorGroup('navy blue')).toBe('Azul');
    expect(detectColorGroup('silver metallic')).toBe('Cinza');
  });

  it('falls back to capitalized first word for unknown', () => {
    expect(detectColorGroup('unicorn sparkle')).toBe('Unicorn');
  });
});

describe('parseMaterials', () => {
  it('parses array', () => {
    expect(parseMaterials(['Plástico', 'Metal'])).toEqual(['Plástico', 'Metal']);
  });
  it('filters empty values from array', () => {
    expect(parseMaterials(['Plástico', '', null])).toEqual(['Plástico']);
  });
  it('parses comma-separated string', () => {
    expect(parseMaterials('Plástico, Metal, Vidro')).toEqual(['Plástico', 'Metal', 'Vidro']);
  });
  it('returns empty array for null/undefined', () => {
    expect(parseMaterials(null)).toEqual([]);
    expect(parseMaterials(undefined)).toEqual([]);
  });
  it('returns empty array for non-string/array types', () => {
    expect(parseMaterials(42)).toEqual([]);
  });
});
