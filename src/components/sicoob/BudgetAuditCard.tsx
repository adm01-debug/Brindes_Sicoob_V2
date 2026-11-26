import React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Scale } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/format";
import {
  currentBudgetPeriod,
  sicoobBudgetService,
  type BudgetPeriod,
} from "@/services/sicoob/budgetService";

export const BUDGET_AUDIT_QUERY_KEY = "sicoob-budget-audit";

type BudgetAuditRow = Awaited<ReturnType<typeof sicoobBudgetService.listBudgetAudit>>[number];

const CENTAVO = 0.005;

function formatCompetencia(ano: number | null, mes: number | null) {
  if (!ano || !mes) return "—";
  return `${String(mes).padStart(2, "0")}/${ano}`;
}

function hasDivergencia(row: BudgetAuditRow) {
  return Math.abs(row.discrepancia ?? 0) > CENTAVO;
}

function toPeriodInput(period: BudgetPeriod) {
  return `${period.year}-${String(period.month).padStart(2, "0")}`;
}

function fromPeriodInput(value: string): BudgetPeriod | null {
  const [ano, mes] = value.split("-").map(Number);
  if (!ano || !mes) return null;
  return { year: ano, month: mes };
}

function DiscrepanciaBadge({ row }: { row: BudgetAuditRow }) {
  if (!hasDivergencia(row)) {
    return (
      <Badge variant="outline" className="gap-1 border-status-delivered/20 bg-status-delivered/10 text-status-delivered">
        <CheckCircle2 className="h-3 w-3" />
        Conciliado
      </Badge>
    );
  }
  return (
    <Badge variant="destructive" className="gap-1">
      <AlertTriangle className="h-3 w-3" />
      {formatCurrency(row.discrepancia ?? 0)}
    </Badge>
  );
}

function BudgetAuditRows({ rows }: { rows: BudgetAuditRow[] }) {
  return (
    <TableBody>
      {rows.map((row) => (
        <TableRow key={`${row.pa_id}-${row.ano}-${row.mes}`} className={hasDivergencia(row) ? "bg-destructive/5" : undefined}>
          <TableCell className="font-medium">{row.pa_nome ?? "PA sem nome"}</TableCell>
          <TableCell>{formatCompetencia(row.ano, row.mes)}</TableCell>
          <TableCell>{formatCurrency(row.verba_total ?? 0)}</TableCell>
          <TableCell>{formatCurrency(row.verba_registrada ?? 0)}</TableCell>
          <TableCell>{formatCurrency(row.verba_calculada_pedidos ?? 0)}</TableCell>
          <TableCell>
            <DiscrepanciaBadge row={row} />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}

function BudgetAuditStatus({
  isLoading,
  error,
  rows,
}: {
  isLoading: boolean;
  error: Error | null;
  rows: BudgetAuditRow[] | undefined;
}) {
  if (isLoading) return <Skeleton className="h-24 w-full" />;

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Não foi possível carregar a conciliação</AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
      </Alert>
    );
  }

  if (!rows || rows.length === 0) {
    return (
      <Alert>
        <Scale className="h-4 w-4" />
        <AlertTitle>Nenhuma verba registrada nesta competência</AlertTitle>
        <AlertDescription>
          Assim que houver verba definida para os PAs, a conciliação aparece aqui automaticamente.
        </AlertDescription>
      </Alert>
    );
  }

  return null;
}

export function BudgetAuditCard() {
  const [period, setPeriod] = React.useState<BudgetPeriod>(() => currentBudgetPeriod());

  const {
    data: rows,
    isLoading,
    error,
  } = useQuery({
    queryKey: [BUDGET_AUDIT_QUERY_KEY, period.year, period.month],
    queryFn: () => sicoobBudgetService.listBudgetAudit(period),
  });

  const divergentes = (rows ?? []).filter(hasDivergencia);
  const semConteudo = isLoading || Boolean(error) || !rows || rows.length === 0;

  return (
    <Card className="border-[1.5px]">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-sicoob-green" />
            Conciliação de Verba
          </CardTitle>
          <CardDescription>
            Compara o consumo registrado na verba com a soma dos pedidos confirmados no mês.
          </CardDescription>
        </div>
        <Input
          type="month"
          aria-label="Competência da conciliação de verba"
          className="w-40"
          value={toPeriodInput(period)}
          onChange={(event) => {
            const next = fromPeriodInput(event.target.value);
            if (next) setPeriod(next);
          }}
        />
      </CardHeader>
      <CardContent className="space-y-4">
        <BudgetAuditStatus isLoading={isLoading} error={error as Error | null} rows={rows} />

        {!semConteudo && divergentes.length > 0 && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>
              {divergentes.length} PA(s) com divergência entre verba registrada e pedidos confirmados
            </AlertTitle>
            <AlertDescription>
              Conferir os pedidos do mês antes de liberar novo compromisso de verba.
            </AlertDescription>
          </Alert>
        )}

        {!semConteudo && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PA</TableHead>
                <TableHead>Competência</TableHead>
                <TableHead>Verba total</TableHead>
                <TableHead>Registrada</TableHead>
                <TableHead>Calculado nos pedidos</TableHead>
                <TableHead>Situação</TableHead>
              </TableRow>
            </TableHeader>
            <BudgetAuditRows rows={rows} />
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export default BudgetAuditCard;
