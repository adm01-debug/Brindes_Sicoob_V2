/**
 * As OUTRAS duas saídas para orçamento, que ficam na tela ao mesmo tempo.
 *
 * Travar só o "Gerar Orçamento" do resumo confirmado não fecha o bug: com
 * produto escolhido, step != 'product' e personalizações > 0, a barra lateral
 * (`PersonalizationSummary`) e a barra fixa do celular
 * (`MobilePersonalizationSummary`) estão montadas no MESMO estado, e as duas
 * disparam o mesmo `handleGenerateQuote`, que leva `wizard.totals` — o total da
 * tiragem anterior — para /orcamentos/novo.
 *
 * O teste do `ConfirmedSummary` não pegava isso porque monta aquele componente
 * isolado. Por isso este arquivo monta os dois vizinhos.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/simulator/wizard/WizardMockupPreview', () => ({
  WizardMockupPreview: () => null,
}));

import { TooltipProvider } from '@/components/ui/tooltip';
import { PersonalizationSummary } from '@/components/simulator/wizard/PersonalizationSummary';
import { MobilePersonalizationSummary } from '@/components/simulator/wizard/MobilePersonalizationSummary';
import type { UseSimulatorWizardReturn } from '@/hooks/simulator/useSimulatorWizard';

function wizardStub(precoDesatualizado: boolean): UseSimulatorWizardReturn {
  return {
    precoDesatualizado,
    quantity: 1000,
    effectivePrice: 10,
    selectedProduct: { id: 'p1', name: 'Caneta', sku: 'SKU-1' },
    hasAvailableLocations: true,
    isEditingPersonalization: false,
    availableLocations: [{ id: 'loc-1', locationName: 'Frente' }],
    canUndo: false,
    canRedo: false,
    undo: vi.fn(),
    redo: vi.fn(),
    setQuantity: vi.fn(),
    duplicatePersonalization: vi.fn(),
    removePersonalization: vi.fn(),
    editPersonalization: vi.fn(),
    personalizations: [
      {
        id: 'per-1',
        index: 0,
        location: { locationName: 'Frente', id: 'loc-1' },
        technique: { id: 't1', code: 'TC', name: 'Serigrafia' },
        specs: { colors: 2, width: 5, height: 5 },
        pricing: {
          unitPrice: 1,
          setupPrice: 10,
          subtotal: 100,
          totalPrice: 110,
          costPerUnit: 1.1,
          budgetCode: 'ORC-1',
          productionDays: 5,
          _needsRecalc: precoDesatualizado,
        },
      },
    ],
    totals: {
      productTotal: 10000,
      customizationTotal: 110,
      grandTotal: 10110,
      grandTotalPerUnit: 10.11,
      maxDays: 5,
    },
  } as unknown as UseSimulatorWizardReturn;
}

describe('barra lateral (PersonalizationSummary)', () => {
  it('preço em dia: o CTA da lateral fica liberado', () => {
    render(
      <TooltipProvider>
        <PersonalizationSummary wizard={wizardStub(false)} onGenerateQuote={vi.fn()} />
      </TooltipProvider>,
    );
    expect(screen.getByTestId('gerar-orcamento-lateral')).toBeEnabled();
  });

  it('preço desatualizado: o CTA da lateral tranca junto com o do resumo', () => {
    render(
      <TooltipProvider>
        <PersonalizationSummary wizard={wizardStub(true)} onGenerateQuote={vi.fn()} />
      </TooltipProvider>,
    );
    expect(screen.getByTestId('gerar-orcamento-lateral')).toBeDisabled();
  });
});

describe('barra fixa do celular (MobilePersonalizationSummary)', () => {
  it('preço em dia: o CTA compacto fica liberado', () => {
    render(
      <TooltipProvider>
        <MobilePersonalizationSummary
          wizard={wizardStub(false)}
          onAddNew={vi.fn()}
          onGenerateQuote={vi.fn()}
        />
      </TooltipProvider>,
    );
    expect(screen.getByTestId('gerar-orcamento-mobile')).toBeEnabled();
  });

  it('preço desatualizado: o CTA compacto tranca', () => {
    render(
      <TooltipProvider>
        <MobilePersonalizationSummary
          wizard={wizardStub(true)}
          onAddNew={vi.fn()}
          onGenerateQuote={vi.fn()}
        />
      </TooltipProvider>,
    );
    expect(screen.getByTestId('gerar-orcamento-mobile')).toBeDisabled();
  });
});
