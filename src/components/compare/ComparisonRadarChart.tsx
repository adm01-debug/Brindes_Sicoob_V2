/**
 * ComparisonRadarChart — Radar visual de até 5 dimensões para múltiplos produtos.
 * Eixos: Preço (invertido), Estoque, Variedade de cores, Qtd mínima (invertido), Prazo de entrega.
 */
import { useMemo } from "react";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from "recharts";
import type { Product } from "@/hooks/useProducts";

interface ComparisonRadarChartProps {
  products: Product[];
  className?: string;
}

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--success))",
  "hsl(var(--warning))",
  "hsl(var(--destructive))",
];

// PLB-04: eixo de prazo real do catalogo (leadTimeDays), em dias uteis.
// Sem prazo cadastrado o produto pontua zero, nao uma media inventada.
function prazoScore(dias: number | null | undefined): number {
  const valor = Number(dias ?? 0);
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  if (valor <= 3) return 100;
  if (valor <= 7) return 80;
  if (valor <= 15) return 60;
  if (valor <= 30) return 40;
  return 20;
}

export function ComparisonRadarChart({ products, className }: ComparisonRadarChartProps) {
  const data = useMemo(() => {
    if (!products || products.length === 0) return [];

    const prices = products.map(p => Number(p.price ?? 0));
    const stocks = products.map(p => Number(p.stock ?? 0));
    const mins = products.map(p => Number(p.minQuantity ?? 1));
    const colorCounts = products.map(p => p.colors?.length ?? 0);

    const maxPrice = Math.max(...prices, 1);
    const maxStock = Math.max(...stocks, 1);
    const maxMin = Math.max(...mins, 1);
    const maxColors = Math.max(...colorCounts, 1);

    const axes = [
      { key: "Preço", values: prices.map(v => Math.round((1 - v / maxPrice) * 100)) },
      { key: "Estoque", values: stocks.map(v => Math.round((v / maxStock) * 100)) },
      { key: "Cores", values: colorCounts.map(v => Math.round((v / maxColors) * 100)) },
      { key: "Qtd. mín", values: mins.map(v => Math.round((1 - (v - 1) / Math.max(1, maxMin - 1)) * 100)) },
      { key: "Prazo", values: products.map(p => prazoScore(p.leadTimeDays)) },
    ];

    return axes.map(axis => {
      const row: Record<string, string | number> = { axis: axis.key };
      products.forEach((p, i) => {
        row[String(p.id)] = Math.max(0, Math.min(100, axis.values[i] ?? 0));
      });
      return row;
    });
  }, [products]);

  if (products.length < 2) return null;

  return (
    <div className={className}>
      <div className="rounded-2xl border bg-card p-4">
        <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
          <span className="inline-block w-1 h-4 bg-primary rounded-full" />
          Radar comparativo (0–100, maior é melhor)
        </h3>
        <ResponsiveContainer width="100%" height={320}>
          <RadarChart data={data} outerRadius="75%">
            <PolarGrid stroke="hsl(var(--border))" />
            <PolarAngleAxis dataKey="axis" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
            <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                background: "hsl(var(--popover))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 8,
                fontSize: 12,
              }}
              formatter={(value: number, name: string) => {
                const p = products.find(x => String(x.id) === name);
                return [value, p?.name ?? name];
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              formatter={(value) => {
                const p = products.find(x => String(x.id) === value);
                return p?.name?.slice(0, 28) ?? value;
              }}
            />
            {products.map((p, i) => (
              <Radar
                key={String(p.id)}
                name={String(p.id)}
                dataKey={String(p.id)}
                stroke={COLORS[i % COLORS.length]}
                fill={COLORS[i % COLORS.length]}
                fillOpacity={0.18}
                strokeWidth={2}
              />
            ))}
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
