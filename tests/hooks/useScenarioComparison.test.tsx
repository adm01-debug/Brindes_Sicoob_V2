/**
 * FE-121: o hook precisa derivar o cenário atual do wizard e guardar A/B.
 */
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useScenarioComparison } from '@/hooks/simulator/useScenarioComparison';
import type { UseSimulatorWizardReturn } from '@/hooks/simulator/useSimulatorWizard';

function wizardStub(overrides: Partial<UseSimulatorWizardReturn> = {}): UseSimulatorWizardReturn {
  return {
    selectedProduct: { name: 'Caneca Porcelana', sku: 'CAN-01' },
    quantity: 500,
    personalizations: [{ technique: { name: 'Serigrafia' }, pricing: { totalPrice: 2500, productionDays: 12 } }],
    totals: { productTotal: 10000, customizationTotal: 2500, grandTotal: 12500, grandTotalPerUnit: 25, maxDays: 12 },
    ...overrides,
  } as unknown as UseSimulatorWizardReturn;
}

describe('useScenarioComparison', () => {
  it('deriva o cenário atual do wizard', () => {
    const { result } = renderHook(() => useScenarioComparison(wizardStub()));
    expect(result.current.currentScenario).toEqual({
      productName: 'Caneca Porcelana',
      quantity: 500,
      techniques: ['Serigrafia'],
      grandTotal: 12500,
      grandTotalPerUnit: 25,
      maxDays: 12,
    });
  });

  it('não oferece cenário sem personalização confirmada', () => {
    const { result } = renderHook(() => useScenarioComparison(wizardStub({ personalizations: [] })));
    expect(result.current.currentScenario).toBeNull();
  });

  it('salva e limpa os cenários A e B', () => {
    const { result } = renderHook(() => useScenarioComparison(wizardStub()));
    act(() => result.current.saveAsScenario('A'));
    act(() => result.current.saveAsScenario('B'));
    expect(result.current.scenarioA?.grandTotal).toBe(12500);
    expect(result.current.scenarioB?.label).toBe('B');
    act(() => result.current.clearScenario('A'));
    expect(result.current.scenarioA).toBeNull();
    expect(result.current.scenarioB).not.toBeNull();
  });
});
