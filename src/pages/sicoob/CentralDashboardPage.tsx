import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Building2, FileText, ShoppingCart, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCurrency } from '@/lib/format';
import {
  CENTRAL_PERIODOS,
  getCentralConsolidado,
  somarConsolidado,
  type CentralConsolidadoRow,
  type CentralConsolidadoTotais,
  type CentralPeriodo,
} from '@/services/sicoob/centralService';

export default function CentralDashboardPage() {
  const [dias, setDias] = useState<CentralPeriodo>(90);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['central-consolidado', dias],
    queryFn: () => getCentralConsolidado(dias),
  });

  const rows = data ?? [];
  const totais = somarConsolidado(rows);

  if (isError) {
    return <CentralLoadError message={error instanceof Error ? error.message : null} onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Visão da Central</h1>
          <p className="text-sm text-muted-foreground">
            Consolidado das Singulares vinculadas à sua Central.
          </p>
        </div>
        <Select value={String(dias)} onValueChange={(v) => setDias(Number(v) as CentralPeriodo)}>
          <SelectTrigger className="w-[180px]" aria-label="Período">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CENTRAL_PERIODOS.map((d) => (
              <SelectItem key={d} value={String(d)}>
                Últimos {d} dias
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <MetricGrid totais={totais} isLoading={isLoading} />
      <ConsolidadoTable rows={rows} isLoading={isLoading} />
    </div>
  );
}

function CentralLoadError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Não foi possível carregar a visão da Central</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        Os números não foram substituídos por estimativas.{message ? ` ${message}` : ''}
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Tentar novamente
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function MetricGrid({ totais, isLoading }: { totais: CentralConsolidadoTotais; isLoading: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricCard
        titulo="Singulares"
        valor={String(totais.singulares)}
        icon={<Building2 className="h-4 w-4" />}
        isLoading={isLoading}
      />
      <MetricCard
        titulo="Orçamentos"
        valor={String(totais.orcamentos)}
        descricao={`${totais.orcamentos_aprovados} aprovados`}
        icon={<FileText className="h-4 w-4" />}
        isLoading={isLoading}
      />
      <MetricCard
        titulo="Valor aprovado"
        valor={formatCurrency(totais.valor_aprovado)}
        icon={<TrendingUp className="h-4 w-4" />}
        isLoading={isLoading}
      />
      <MetricCard
        titulo="Pedidos"
        valor={String(totais.pedidos)}
        icon={<ShoppingCart className="h-4 w-4" />}
        isLoading={isLoading}
      />
    </div>
  );
}

function ConsolidadoTable({ rows, isLoading }: { rows: CentralConsolidadoRow[]; isLoading: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Por Singular</CardTitle>
        <CardDescription>Detalhamento do período selecionado.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma Singular vinculada à sua Central no período. Se o vínculo existir, peça a um
            administrador da Promo para conferir o cadastro.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Singular</TableHead>
                <TableHead className="text-right">Orçamentos</TableHead>
                <TableHead className="text-right">Aprovados</TableHead>
                <TableHead className="text-right">Valor aprovado</TableHead>
                <TableHead className="text-right">Pedidos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.singular_id}>
                  <TableCell className="font-medium">{row.singular_name}</TableCell>
                  <TableCell className="text-right">{row.orcamentos}</TableCell>
                  <TableCell className="text-right">{row.orcamentos_aprovados}</TableCell>
                  <TableCell className="text-right">{formatCurrency(row.valor_aprovado)}</TableCell>
                  <TableCell className="text-right">{row.pedidos}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function MetricCard({
  titulo,
  valor,
  descricao,
  icon,
  isLoading,
}: {
  titulo: string;
  valor: string;
  descricao?: string;
  icon: ReactNode;
  isLoading: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{titulo}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <>
            <div className="text-2xl font-semibold">{valor}</div>
            {descricao ? <p className="text-xs text-muted-foreground">{descricao}</p> : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
