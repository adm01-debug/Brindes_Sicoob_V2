import { describe, expect, it } from 'vitest';
import { buildSlos, evaluateMetric, percentile } from '@/hooks/infrastructure/useServiceLevels';

const row = (name: string, value: number, at = '2026-12-01T00:00:00.000Z') => ({
  metadata: { name, value },
  created_at: at,
});

describe('SLIs medidos (DOC-33)', () => {
  it('percentile interpola entre amostras vizinhas', () => {
    expect(percentile([10, 20, 30, 40], 0.5)).toBe(25);
    expect(percentile([], 0.75)).toBeNull();
  });

  it('menos de 10 amostras nao vira veredito', () => {
    const r = evaluateMetric('LCP', [1000, 1200, 900]);
    expect(r.status).toBe('sem_dados');
    expect(r.p75).not.toBeNull();
  });

  it('p75 acima da meta e atencao; abaixo e bom', () => {
    const lento = evaluateMetric('LCP', Array(20).fill(4000));
    const rapido = evaluateMetric('LCP', Array(20).fill(1000));
    expect(lento.status).toBe('atencao');
    expect(rapido.status).toBe('bom');
  });

  it('separa as metricas pelo metadata.name e ignora lixo', () => {
    const rows = [
      ...Array(12).fill(0).map(() => row('LCP', 2000)),
      ...Array(12).fill(0).map(() => row('INP', 300)),
      row('OUTRA', 1, '2026-12-02T00:00:00.000Z'),
      row('LCP', 2100, '2026-12-03T00:00:00.000Z'),
    ];
    const r = buildSlos(rows, 30);
    const lcp = r.metrics.find((m) => m.metric === 'LCP')!;
    const inp = r.metrics.find((m) => m.metric === 'INP')!;
    expect(lcp.samples).toBe(13);
    expect(lcp.status).toBe('bom');
    expect(inp.status).toBe('atencao');
    expect(r.metrics.find((m) => m.metric === 'CLS')!.samples).toBe(0);
    expect(r.lastSampleAt).toBe('2026-12-03T00:00:00.000Z');
  });
});
