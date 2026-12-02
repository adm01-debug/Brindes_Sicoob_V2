/**
 * O resumo confirmado do simulador não pode levar preço de outra tiragem para
 * fora do portal.
 *
 * Quando a quantidade muda, o reducer marca `_needsRecalc` e o wizard chama o
 * RPC oficial. Se esse recálculo falha, o total na tela continua sendo o da
 * tiragem anterior — e as três saídas (Gerar Orçamento, Copiar, WhatsApp)
 * levavam esse número adiante sem nenhum aviso.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/simulator/wizard/QuantityRangeComparison', () => ({
  QuantityRangeComparison: () => null,
}));
vi.mock('@/components/simulator/wizard/WizardMockupPreview', () => ({
  WizardMockupPreview: () => null,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ConfirmedSummary } from '@/components/simulator/wizard/ConfirmedSummary';
import type { UseSimulatorWizardReturn } from '@/hooks/simulator/useSimulatorWizard';

function wizardStub(precoDesatualizado: boolean): UseSimulatorWizardReturn {
  return {
    precoDesatualizado,
    quantity: 1000,
    effectivePrice: 10,
    selectedProduct: { id: 'p1', name: 'Caneta', sku: 'SKU-1' },
    hasAvailableLocations: true,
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
        id: 'per-1', index: 0,
        location: { locationName: 'Frente', id: 'loc-1' },
        technique: { id: 't1', code: 'TC', name: 'Serigrafia' },
        specs: { colors: 2, width: 5, height: 5 },
        pricing: {
          unitPrice: 1, setupPrice: 10, subtotal: 100, totalPrice: 110,
          costPerUnit: 1.1, budgetCode: 'ORC-1', productionDays: 5,
          _needsRecalc: precoDesatualizado,
        },
      },
    ],
    totals: { productTotal: 10000, customizationTotal: 110, grandTotal: 10110, grandTotalPerUnit: 10.11, maxDays: 5 },
  } as unknown as UseSimulatorWizardReturn;
}

function renderizar(precoDesatualizado: boolean) {
  const onGenerateQuote = vi.fn();
  const onCopy = vi.fn();
  render(
    <ConfirmedSummary
      wizard={wizardStub(precoDesatualizado)}
      onAddAnother={vi.fn()}
      onGenerateQuote={onGenerateQuote}
      onCopy={onCopy}
    />,
  );
  return { onGenerateQuote, onCopy };
}

describe('ConfirmedSummary — preço de outra tiragem', () => {
  it('preço em dia: sem aviso e com as saídas liberadas', () => {
    renderizar(false);
    expect(screen.queryByTestId('aviso-preco-desatualizado')).toBeNull();
    expect(screen.getByRole('button', { name: /Gerar Orçamento/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Copiar/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /WhatsApp/i })).toBeEnabled();
  });

  it('preço desatualizado: avisa e tranca as três saídas', () => {
    renderizar(true);
    const aviso = screen.getByTestId('aviso-preco-desatualizado');
    expect(aviso).toHaveAttribute('role', 'alert');
    expect(aviso.textContent).toMatch(/tiragem anterior/i);
    expect(screen.getByRole('button', { name: /Gerar Orçamento/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Copiar/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /WhatsApp/i })).toBeDisabled();
  });
});
