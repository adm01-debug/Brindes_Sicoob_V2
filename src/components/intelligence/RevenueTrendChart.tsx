import { TrendingUp } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRevenueTrend } from "@/hooks/useCommercialIntelligence";

const brl = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

interface Props {
  days?: number;
  categoryId?: string | null;
  supplierId?: string | null;
  productId?: string | null;
}

/**
 * FE-141 / ADM-45: tendência de receita (faturado x cotado por dia).
 * Consome `useRevenueTrend`, que existia no hook e não era renderizado por nenhuma tela.
 */
export function RevenueTrendChart({ days = 30, categoryId, supplierId, productId }: Props) {
  const { data: points, isLoading } = useRevenueTrend(days, categoryId, supplierId, productId);

  const totalRevenue = (points ?? []).reduce((sum, point) => sum + point.revenue, 0);
  const totalQuotes = (points ?? []).reduce((sum, point) => sum + point.quotes, 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg skin-icon flex items-center justify-center">
            <TrendingUp className="h-3.5 w-3.5" />
          </div>
          Tendência de Receita
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-56 w-full rounded" />
        ) : !points?.length ? (
          <p className="text-sm text-muted-foreground">Sem movimento no período.</p>
        ) : (
          <RevenueBody points={points} totalRevenue={totalRevenue} totalQuotes={totalQuotes} />
        )}
      </CardContent>
    </Card>
  );
}

interface BodyProps {
  points: { date: string; revenue: number; orders: number; quotes: number }[];
  totalRevenue: number;
  totalQuotes: number;
}

function RevenueBody({ points, totalRevenue, totalQuotes }: BodyProps) {
  return (
    <>
      <div className="flex gap-6 mb-3 text-sm">
        <span>
          Faturado: <strong>{brl(totalRevenue)}</strong>
        </span>
        <span className="text-muted-foreground">
          Cotado: <strong>{brl(totalQuotes)}</strong>
        </span>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={points} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
          <Tooltip formatter={(v: number, name: string) => [brl(v), name === "revenue" ? "Faturado" : "Cotado"]} />
          <Area type="monotone" dataKey="revenue" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.18} name="Faturado" />
          <Area type="monotone" dataKey="quotes" stroke="var(--muted-foreground)" fill="transparent" strokeDasharray="4 3" name="Cotado" />
        </AreaChart>
      </ResponsiveContainer>
    </>
  );
}