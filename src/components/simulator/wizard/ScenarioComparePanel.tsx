/**
 * FE-121 — comparação de cenários A x B do simulador.
 *
 * O simulador antigo (`components/simulator/ScenarioComparison.tsx`) tinha
 * estado de cenários e comparação de preço/prazo, mas o `SimuladorWizard`
 * nunca montou esse painel: o hook `useSimulation` expunha `scenarioA`,
 * `scenarioB`, `saveAsScenario` e `clearScenario` sem nenhum consumidor.
 * Este painel liga a mesma funcionalidade ao modelo do wizard, onde o
 * vendedor guarda a configuração confirmada e compara com outra tiragem ou
 * outra técnica antes de fechar o orçamento.
 */

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowRight, GitCompare, Save, Trash2, TrendingDown, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import { formatCurrency } from "@/lib/format";

export interface WizardScenario {
  id: string;
  label: "A" | "B";
  productName: string;
  quantity: number;
  techniques: string[];
  grandTotal: number;
  grandTotalPerUnit: number;
  maxDays: number;
  createdAt: Date;
}

export type WizardScenarioInput = Omit<WizardScenario, "id" | "label" | "createdAt">;

interface ScenarioComparePanelProps {
  scenarioA: WizardScenario | null;
  scenarioB: WizardScenario | null;
  current: WizardScenarioInput | null;
  onSave: (label: "A" | "B") => void;
  onClear: (label: "A" | "B") => void;
}

function ScenarioSlot({ label, scenario, canSave, onSave, onClear }: {
  label: "A" | "B";
  scenario: WizardScenario | null;
  canSave: boolean;
  onSave: () => void;
  onClear: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Cenário {label}</span>
        {scenario ? (
          <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive" onClick={onClear} aria-label={`Limpar cenário ${label}`}>
            <Trash2 className="mr-1 h-3 w-3" />Limpar
          </Button>
        ) : null}
      </div>
      {scenario ? (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="rounded-lg border border-primary/30 bg-primary/10 p-3">
          <p className="truncate text-sm font-medium">{scenario.productName}</p>
          <p className="text-xs text-muted-foreground">{scenario.quantity} un · {scenario.techniques.join(" + ") || "sem gravação"}</p>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Total:</span>
            <span className="font-bold text-primary">{formatCurrency(scenario.grandTotal)}</span>
          </div>
          <p className="mt-1 text-right text-xs text-muted-foreground">{formatCurrency(scenario.grandTotalPerUnit)}/un{scenario.maxDays > 0 ? ` · ~${scenario.maxDays} dias` : ""}</p>
        </motion.div>
      ) : (
        <Button variant="outline" className="h-24 w-full border-dashed" onClick={onSave} disabled={!canSave} aria-label={`Salvar como cenário ${label}`}>
          <Save className="mr-2 h-4 w-4" />Salvar como {label}
        </Button>
      )}
    </div>
  );
}

function PriceDelta({ scenarioA, scenarioB }: { scenarioA: WizardScenario; scenarioB: WizardScenario }) {
  const priceDiff = scenarioB.grandTotal - scenarioA.grandTotal;
  const daysDiff = scenarioB.maxDays - scenarioA.maxDays;
  const priceDiffPercent = scenarioA.grandTotal > 0 ? (priceDiff / scenarioA.grandTotal) * 100 : 0;
  const priceLabel = priceDiff === 0 ? "Mesmo total" : `${priceDiff > 0 ? "+" : ""}${formatCurrency(priceDiff)} (${priceDiffPercent.toFixed(1)}%)`;
  const daysLabel = daysDiff === 0 ? "Mesmo prazo" : `${daysDiff > 0 ? "+" : ""}${daysDiff} dias`;
  return (
    <div className="self-center text-sm text-muted-foreground">
      <p className={priceDiff === 0 ? undefined : priceDiff > 0 ? "text-destructive" : "text-success"}>{priceLabel}</p>
      <p className="mt-1">{daysLabel}</p>
    </div>
  );
}

function ComparisonResult({ scenarioA, scenarioB }: { scenarioA: WizardScenario; scenarioB: WizardScenario }) {
  const priceDiff = scenarioB.grandTotal - scenarioA.grandTotal;
  const winner = priceDiff <= 0 ? ("A" as const) : ("B" as const);
  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="overflow-hidden">
      <div className="rounded-xl border border-success/30 bg-gradient-to-br from-success/10 to-primary/10 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Trophy className="h-5 w-5 text-success" /><span className="font-semibold">Resultado da comparação</span>
        </div>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <Badge variant={winner === "A" ? "default" : "outline"}>Cenário A</Badge>
            <p className="mt-1 font-bold">{formatCurrency(scenarioA.grandTotal)}</p>
          </div>
          <PriceDelta scenarioA={scenarioA} scenarioB={scenarioB} />
          <div>
            <Badge variant={winner === "B" ? "default" : "outline"}>Cenário B</Badge>
            <p className="mt-1 font-bold">{formatCurrency(scenarioB.grandTotal)}</p>
          </div>
        </div>
        {priceDiff !== 0 ? (
          <div className="mt-4 rounded-lg border bg-card/50 p-3 text-center">
            <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><TrendingDown className="h-4 w-4" />Economia escolhendo {winner}:</p>
            <p className="text-2xl font-bold text-success">{formatCurrency(Math.abs(priceDiff))}</p>
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}

export function ScenarioComparePanel({ scenarioA, scenarioB, current, onSave, onClear }: ScenarioComparePanelProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <GitCompare className="h-4 w-4 text-primary" />Comparar cenários
        </CardTitle>
        <CardDescription>
          Salve a configuração atual como Cenário A, altere tiragem ou técnica e salve como B para comparar preço e prazo antes de fechar o orçamento.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <ScenarioSlot label="A" scenario={scenarioA} canSave={current !== null} onSave={() => onSave("A")} onClear={() => onClear("A")} />
          <ScenarioSlot label="B" scenario={scenarioB} canSave={current !== null} onSave={() => onSave("B")} onClear={() => onClear("B")} />
        </div>
        {scenarioA && scenarioB ? <ComparisonResult scenarioA={scenarioA} scenarioB={scenarioB} /> : null}
        {!scenarioA && !scenarioB ? (
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <ArrowRight className="h-3 w-3" />Nenhum cenário salvo ainda.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
