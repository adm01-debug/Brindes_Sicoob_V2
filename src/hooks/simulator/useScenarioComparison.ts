/**
 * FE-121 — estado dos cenários A x B do simulador.
 *
 * Fica num hook para o `StepComparison` só montar o painel: o modelo de
 * cenário é do wizard (`totals`/`personalizations`), não do simulador antigo,
 * cujo `useSimulation` guardava `scenarioA`/`scenarioB` sem consumidor.
 */
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import type { UseSimulatorWizardReturn } from "./useSimulatorWizard";
import type { WizardScenario, WizardScenarioInput } from "@/components/simulator/wizard/ScenarioComparePanel";

export interface UseScenarioComparisonReturn {
  scenarioA: WizardScenario | null;
  scenarioB: WizardScenario | null;
  currentScenario: WizardScenarioInput | null;
  saveAsScenario: (label: "A" | "B") => void;
  clearScenario: (label: "A" | "B") => void;
}

export function useScenarioComparison(wizard: UseSimulatorWizardReturn): UseScenarioComparisonReturn {
  const [scenarioA, setScenarioA] = useState<WizardScenario | null>(null);
  const [scenarioB, setScenarioB] = useState<WizardScenario | null>(null);

  const currentScenario = useMemo<WizardScenarioInput | null>(() => {
    if (wizard.personalizations.length === 0 || wizard.quantity <= 0) return null;
    return {
      productName: wizard.selectedProduct?.name ?? "Produto",
      quantity: wizard.quantity,
      techniques: wizard.personalizations.map((personalization) => personalization.technique.name),
      grandTotal: wizard.totals.grandTotal,
      grandTotalPerUnit: wizard.totals.grandTotalPerUnit,
      maxDays: wizard.totals.maxDays,
    };
  }, [wizard.personalizations, wizard.selectedProduct, wizard.quantity, wizard.totals]);

  const saveAsScenario = useCallback((label: "A" | "B") => {
    if (!currentScenario) return;
    const scenario: WizardScenario = { ...currentScenario, id: `${label}-${Date.now()}`, label, createdAt: new Date() };
    if (label === "A") setScenarioA(scenario); else setScenarioB(scenario);
    toast.success(`Configuração salva como Cenário ${label}`);
  }, [currentScenario]);

  const clearScenario = useCallback((label: "A" | "B") => {
    if (label === "A") setScenarioA(null); else setScenarioB(null);
  }, []);

  return { scenarioA, scenarioB, currentScenario, saveAsScenario, clearScenario };
}
