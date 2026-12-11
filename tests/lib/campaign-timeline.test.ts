import { describe, expect, it } from 'vitest';
import { calcularViabilidadeCampanha, rotuloViabilidade } from '@/lib/sicoob/campaignTimeline';

const HOJE = new Date(2026, 11, 11); // 2026-12-11

describe('calcularViabilidadeCampanha', () => {
  it('retorna sem_prazo quando falta data limite', () => {
    const r = calcularViabilidadeCampanha(null, 10, HOJE);
    expect(r.feasibility).toBe('sem_prazo');
    expect(r.diasRestantes).toBeNull();
  });

  it('retorna sem_prazo quando falta prazo de preparo', () => {
    const r = calcularViabilidadeCampanha('2026-12-31', null, HOJE);
    expect(r.feasibility).toBe('sem_prazo');
  });

  it('retorna viavel com folga confortavel', () => {
    const r = calcularViabilidadeCampanha('2027-01-10', 10, HOJE);
    expect(r.feasibility).toBe('viavel');
    expect(r.diasFolga).toBeGreaterThan(3);
  });

  it('retorna apertado quando a folga e pequena (<=3 dias)', () => {
    const r = calcularViabilidadeCampanha('2026-12-24', 10, HOJE);
    expect(r.diasRestantes).toBe(13);
    expect(r.diasFolga).toBe(3);
    expect(r.feasibility).toBe('apertado');
  });

  it('retorna inviavel quando o prazo de preparo estoura a data limite', () => {
    const r = calcularViabilidadeCampanha('2026-12-15', 10, HOJE);
    expect(r.diasFolga).toBeLessThan(0);
    expect(r.feasibility).toBe('inviavel');
  });

  it('considera o dia da data limite igual a hoje como 0 dias restantes', () => {
    const r = calcularViabilidadeCampanha('2026-12-11', 1, HOJE);
    expect(r.diasRestantes).toBe(0);
    expect(r.feasibility).toBe('inviavel');
  });

  it('rotuloViabilidade cobre todos os estados', () => {
    expect(rotuloViabilidade('sem_prazo')).toMatch(/preparo/);
    expect(rotuloViabilidade('viavel')).toMatch(/confort/);
    expect(rotuloViabilidade('apertado')).toMatch(/apertado/);
    expect(rotuloViabilidade('inviavel')).toMatch(/Inviavel/);
  });
});