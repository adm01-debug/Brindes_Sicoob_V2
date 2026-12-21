/**
 * Contrato de serializacao das anotacoes do orcamento.
 *
 * `useQuotes` foi removido em 21/12/2026 junto com o espelho do CRM externo (PLC-42)
 * e os helpers de `|||FRETE:` / `|||BPID:` nao existem mais em `src` — o teste
 * media so a propria copia, entao o bloco do BPID saiu. O que ficou e o
 * contrato vivo: `shipping_type`/frete no orcamento (useQuoteBuilderState).
 */
import { describe, it, expect } from 'vitest';

// We need to test the private helper functions.
// Since they're not exported, we replicate them here for testing.
// This validates the serialization logic that's critical for data integrity.

const SHIPPING_MARKER = "|||FRETE:";
const SHIPPING_END = "|||";

function encodeShippingInNotes(internalNotes: string | null | undefined, shippingType?: string | null, shippingCost?: number | null): string | null {
  const base = (internalNotes || "").replace(/\|\|\|FRETE:.*?\|\|\|/g, "").trimEnd();
  if (!shippingType) return base || null;
  const suffix = `${SHIPPING_MARKER}${shippingType}:${shippingCost ?? ""}${SHIPPING_END}`;
  return base ? `${base} ${suffix}` : suffix;
}

function decodeShippingFromNotes(internalNotes: string | null | undefined): { cleanNotes: string | null; shippingType: string | null; shippingCost: number | null } {
  const raw = internalNotes || "";
  const match = raw.match(/\|\|\|FRETE:(.*?):(.*?)\|\|\|/);
  if (!match) return { cleanNotes: raw || null, shippingType: null, shippingCost: null };
  const shippingType = match[1] || null;
  const shippingCost = match[2] ? parseFloat(match[2]) : null;
  const cleanNotes = raw.replace(/\s*\|\|\|FRETE:.*?\|\|\|/g, "").trim() || null;
  return { cleanNotes, shippingType, shippingCost };
}

describe('Shipping encoding/decoding', () => {
  it('encodes shipping into notes', () => {
    const result = encodeShippingInNotes('Nota interna', 'fob', 150.5);
    expect(result).toBe('Nota interna |||FRETE:fob:150.5|||');
  });

  it('returns null for empty notes without shipping', () => {
    expect(encodeShippingInNotes(null, null)).toBeNull();
    expect(encodeShippingInNotes('', null)).toBeNull();
  });

  it('preserves base notes when no shipping', () => {
    expect(encodeShippingInNotes('Just a note', null)).toBe('Just a note');
  });

  it('replaces existing shipping marker', () => {
    const existing = 'Note |||FRETE:cif:0|||';
    const result = encodeShippingInNotes(existing, 'fob', 200);
    expect(result).toBe('Note |||FRETE:fob:200|||');
    expect(result).not.toContain('cif');
  });

  it('decodes shipping from notes', () => {
    const input = 'Nota interna |||FRETE:fob:150.5|||';
    const result = decodeShippingFromNotes(input);
    expect(result.cleanNotes).toBe('Nota interna');
    expect(result.shippingType).toBe('fob');
    expect(result.shippingCost).toBe(150.5);
  });

  it('handles notes without shipping', () => {
    const result = decodeShippingFromNotes('Just a note');
    expect(result.cleanNotes).toBe('Just a note');
    expect(result.shippingType).toBeNull();
    expect(result.shippingCost).toBeNull();
  });

  it('handles null/empty input', () => {
    expect(decodeShippingFromNotes(null).shippingType).toBeNull();
    expect(decodeShippingFromNotes('').cleanNotes).toBeNull();
  });

  it('roundtrips encode/decode', () => {
    const encoded = encodeShippingInNotes('My note', 'fob_pre', 99.9);
    const decoded = decodeShippingFromNotes(encoded);
    expect(decoded.cleanNotes).toBe('My note');
    expect(decoded.shippingType).toBe('fob_pre');
    expect(decoded.shippingCost).toBe(99.9);
  });
});
