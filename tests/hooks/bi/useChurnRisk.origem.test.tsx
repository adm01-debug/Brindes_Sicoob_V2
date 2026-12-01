/**
 * ADM-34 — o veredito de churn tem de dizer de onde veio.
 *
 * O hook calculava severidade, motivo e ação sugerida sobre `bi.daysSinceLastOrder`
 * sem olhar a origem do histórico. Dois efeitos: (1) no modo de demonstração o
 * vendedor via "risco alto" de um histórico inventado, sem aviso; (2) quando a
 * consulta do histórico FALHAVA, `daysSinceLastOrder` vinha null e o hook
 * respondia "Sem histórico para avaliar risco" — tratava erro de leitura como
 * cliente novo.
 */
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const useClientBI = vi.fn();
vi.mock('@/hooks/bi/useClientBI', () => ({ useClientBI: () => useClientBI() }));

const { useChurnRisk } = await import('@/hooks/bi/useChurnRisk');

type BIStub = Partial<ReturnType<typeof useClientBI>>;

function biStub(parcial: BIStub = {}) {
  return {
    isMock: false,
    hasData: true,
    isUnavailable: false,
    daysSinceLastOrder: 10,
    recentOrders: [],
    ...parcial,
  };
}

function risco(parcial: BIStub = {}) {
  useClientBI.mockReturnValue(biStub(parcial));
  return renderHook(() => useChurnRisk('cliente-1')).result.current;
}

describe('useChurnRisk — origem do dado', () => {
  it('propaga isMock do histórico de demonstração', () => {
    const resultado = risco({ isMock: true, daysSinceLastOrder: 200 });
    expect(resultado.isMock).toBe(true);
    expect(resultado.atRisk).toBe(true);
    expect(resultado.severity).toBe('high');
  });

  it('histórico real não é marcado como simulado', () => {
    expect(risco({ daysSinceLastOrder: 200 }).isMock).toBe(false);
  });

  it('falha de consulta não vira "sem histórico"', () => {
    const resultado = risco({ isUnavailable: true, hasData: false, daysSinceLastOrder: null });
    expect(resultado.isUnavailable).toBe(true);
    expect(resultado.atRisk).toBe(false);
    expect(resultado.severity).toBe('none');
    expect(resultado.suggestedAction).toMatch(/Histórico indisponível/i);
    expect(resultado.suggestedAction).not.toMatch(/Sem histórico/i);
  });

  it('cliente sem pedidos continua dizendo "sem histórico"', () => {
    const resultado = risco({ hasData: false, daysSinceLastOrder: null });
    expect(resultado.isUnavailable).toBe(false);
    expect(resultado.suggestedAction).toMatch(/Sem histórico para avaliar risco/i);
  });

  it('falha de consulta não deixa resíduo de intervalo médio na tela', () => {
    const resultado = risco({
      isUnavailable: true,
      daysSinceLastOrder: null,
      recentOrders: [
        { id: '1', date: '2026-01-10T00:00:00Z', total: 100, isAnomaly: false, deviation: 0 },
        { id: '2', date: '2026-02-10T00:00:00Z', total: 100, isAnomaly: false, deviation: 0 },
      ],
    });
    expect(resultado.averageInterval).toBeNull();
  });
});
