import React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, PackageCheck } from "lucide-react";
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
import { useAuth } from "@/contexts/AuthContext";
import { formatCurrency } from "@/lib/format";
import { resumoConciliacao, rotuloRecebimento } from "@/lib/sicoob/budgetCloseBlockers";
import {
  currentBudgetPeriod,
  sicoobBudgetService,
  type BudgetPeriod,
} from "@/services/sicoob/budgetService";

export const SETTLEMENT_AUDIT_QUERY_KEY = "sicoob-settlement-audit";

type SettlementRow = Awaited<ReturnType<typeof sicoobBudgetService.listSettlementAudit>>[number];

function toPeriodInput(period: BudgetPeriod) {
  return `${period.year}-${String(period.month).padStart(2, "0")}`;
}

function fromPeriodInput(value: string): BudgetPeriod | null {
  const [ano, mes] = value.split("-").map(Number);
  if (!ano || !mes) return null;
  return { year: ano, month: mes };
}

/** A competencia nasce na verba mais recente; sem verba, cai no mes corrente. */
function useSettlementAuditData() {
  const { user } = useAuth();
  const [period, setPeriod] = React.useState<BudgetPeriod | null>(null);

  const { data: latestPeriod } = useQuery({
    queryKey: [SETTLEMENT_AUDIT_QUERY_KEY, user?.id, "ultima-competencia"],
    queryFn: () => sicoobBudgetService.getLatestBudgetAuditPeriod(),
    staleTime: 60_000,
  });

  const effectivePeriod = period ?? latestPeriod ?? currentBudgetPeriod();

  const { data, isLoading, error } = useQuery({
    queryKey: [
      SETTLEMENT_AUDIT_QUERY_KEY,
      user?.id,
      effectivePeriod.year,
      effectivePeriod.month,
    ],
    queryFn: () => sicoobBudgetService.listSettlementAudit(effectivePeriod),
  });

  return {
    rows: data,
    isLoading,
    error: (error as Error | null) ?? null,
    period: effectivePeriod,
    setPeriod,
  };
}

function CompetenciaPicker({
  period,
  onChange,
}: {
  period: BudgetPeriod;
  onChange: (period: BudgetPeriod) => void;
}) {
  return (
    <Input
      type="month"
      aria-label="Competência da conciliação de entrega e financeiro"
      className="w-40"
      value={toPeriodInput(period)}
      onChange={(event) => {
        const next = fromPeriodInput(event.target.value);
        if (next) onChange(next);
      }}
    />
  );
}

function SituacaoDaQuitacao({ row }: { row: SettlementRow }) {
  if (row.quitado) {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-status-delivered/20 bg-status-delivered/10 text-status-delivered"
      >
        <CheckCircle2 className="h-3 w-3" />
        Quitado
      </Badge>
    );
  }

  const faltando: string[] = [];
  if (!row.documento_ok) faltando.push("Sem NF");
  if (!row.pagamento_ok) faltando.push("Sem baixa");
  if (!row.recebimento_ok) faltando.push("Sem recebimento");

  return (
    <div className="flex flex-wrap gap-1">
      {(faltando.length > 0 ? faltando : ["Conferir"]).map((item) => (
        <Badge key={item} variant="outline" className="border-destructive/20 text-destructive">
          {item}
        </Badge>
      ))}
    </div>
  );
}

function SettlementTable({ rows }: { rows: SettlementRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Pedido</TableHead>
          <TableHead>Total</TableHead>
          <TableHead>Faturado</TableHead>
          <TableHead>Pago</TableHead>
          <TableHead>Recebimento</TableHead>
          <TableHead>Situação</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.order_id ?? row.order_number} className={row.quitado ? undefined : "bg-destructive/5"}>
            <TableCell className="font-mono text-xs">{row.order_number ?? "—"}</TableCell>
            <TableCell>{formatCurrency(row.total_amount ?? 0)}</TableCell>
            <TableCell>{formatCurrency(row.valor_faturado ?? 0)}</TableCell>
            <TableCell>{formatCurrency(row.valor_pago ?? 0)}</TableCell>
            <TableCell className="text-xs">{rotuloRecebimento(row.estado_recebimento)}</TableCell>
            <TableCell>
              <SituacaoDaQuitacao row={row} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function SettlementStatus({
  isLoading,
  error,
  rows,
}: {
  isLoading: boolean;
  error: Error | null;
  rows: SettlementRow[] | undefined;
}) {
  if (isLoading) return <Skeleton className="h-24 w-full" />;

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Não foi possível carregar a conciliação de entrega</AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
      </Alert>
    );
  }

  if (!rows || rows.length === 0) {
    return (
      <Alert>
        <PackageCheck className="h-4 w-4" />
        <AlertTitle>Nenhum pedido nesta competência</AlertTitle>
        <AlertDescription>
          Troque a competência para conferir outro mês ou aguarde a entrada de pedidos.
        </AlertDescription>
      </Alert>
    );
  }

  return null;
}

function QuitacaoAlert({ rows }: { rows: SettlementRow[] }) {
  const resumo = resumoConciliacao(rows);
  if (resumo.pendentes === 0) {
    return (
      <Alert>
        <CheckCircle2 className="h-4 w-4" />
        <AlertTitle>Todos os pedidos do mês estão quitados</AlertTitle>
        <AlertDescription>
          {resumo.pedidos} pedido(s) com documento fiscal, baixa financeira e recebimento completos.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>{resumo.pendentes} de {resumo.pedidos} pedido(s) sem conciliação tripla completa</AlertTitle>
      <AlertDescription>
        Falta documento fiscal, baixa financeira ou recebimento. Valor ainda não pago: {formatCurrency(resumo.valorPendente)}.
      </AlertDescription>
    </Alert>
  );
}

export function SettlementAuditCard() {
  const { rows, isLoading, error, period, setPeriod } = useSettlementAuditData();
  const temLinhas = Boolean(rows && rows.length > 0);

  return (
    <Card className="border-[1.5px]">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-sicoob-green" />
            Conciliação de Entrega e Financeiro
          </CardTitle>
          <CardDescription>
            Confere por pedido se há documento fiscal, baixa financeira e recebimento físico.
          </CardDescription>
        </div>
        <CompetenciaPicker period={period} onChange={setPeriod} />
      </CardHeader>
      <CardContent className="space-y-4">
        <SettlementStatus isLoading={isLoading} error={error} rows={rows} />
        {temLinhas && !isLoading && !error && <QuitacaoAlert rows={rows ?? []} />}
        {temLinhas && !isLoading && !error && <SettlementTable rows={rows ?? []} />}
      </CardContent>
    </Card>
  );
}

export default SettlementAuditCard;