/**
 * FE-121: o painel de cenários A x B precisa salvar a configuração atual e
 * mostrar a diferença de total/prazo, que era a funcionalidade do simulador
 * antigo nunca ligada ao wizard.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ScenarioComparePanel, type WizardScenario, type WizardScenarioInput } from '@/components/simulator/wizard/ScenarioComparePanel';

const current: WizardScenarioInput = {
  productName: 'Caneca Porcelana',
  quantity: 500,
  techniques: ['Serigrafia'],
  grandTotal: 12500,
  grandTotalPerUnit: 25,
  maxDays: 12,
};

function scenario(label: 'A' | 'B', grandTotal: number, maxDays: number): WizardScenario {
  return { ...current, id: label, label, grandTotal, maxDays, createdAt: new Date('2026-12-09T00:00:00Z') };
}

describe('ScenarioComparePanel', () => {
  it('libera o salvamento quando existe configuração atual', () => {
    const onSave = vi.fn();
    render(<ScenarioComparePanel scenarioA={null} scenarioB={null} current={current} onSave={onSave} onClear={vi.fn()} />);
    expect(screen.getByText('Nenhum cenário salvo ainda.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Salvar como cenário A'));
    expect(onSave).toHaveBeenCalledWith('A');
  });

  it('bloqueia o salvamento sem configuração atual', () => {
    render(<ScenarioComparePanel scenarioA={null} scenarioB={null} current={null} onSave={vi.fn()} onClear={vi.fn()} />);
    expect((screen.getByLabelText('Salvar como cenário B') as HTMLButtonElement).disabled).toBe(true);
  });

  it('mostra a economia do cenário mais barato', () => {
    render(<ScenarioComparePanel scenarioA={scenario('A', 12500, 12)} scenarioB={scenario('B', 11000, 18)} current={current} onSave={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByText('Resultado da comparação')).toBeTruthy();
    expect(screen.getByText(/Economia escolhendo/)).toBeTruthy();
    expect(screen.getByText('+6 dias')).toBeTruthy();
  });

  it('limpa o cenário pelo botão do slot', () => {
    const onClear = vi.fn();
    render(<ScenarioComparePanel scenarioA={scenario('A', 12500, 12)} scenarioB={null} current={current} onSave={vi.fn()} onClear={onClear} />);
    fireEvent.click(screen.getByLabelText('Limpar cenário A'));
    expect(onClear).toHaveBeenCalledWith('A');
  });
});
