/**
 * DOC-34: historico dos relatorios mensais de saude enviados a gestao.
 *
 * Antes desta tela o relatorio so existia no corpo de uma resposta HTTP: nao
 * havia como conferir se o mes foi entregue. Aqui o admin ve cada ciclo, o
 * status calculado, a conformidade de SLA e se o e-mail saiu.
 */
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { CheckCircle2, Clock, MailX } from 'lucide-react';

interface MonthlyHealthMetrics {
  total_errors?: number;
  total_slow_queries?: number;
  total_orders?: number;
  sla_compliance_pct?: number | null;
}

interface MonthlyHealthReportRow {
  id: string;
  period: string;
  status: 'Healthy' | 'Degraded' | 'Critical';
  metrics: MonthlyHealthMetrics | null;
  recipients: string[] | null;
  sent_at: string | null;
}

const STATUS_VARIANT = {
  Healthy: 'secondary',
  Degraded: 'default',
  Critical: 'destructive',
} as const;

/** `null` = mes sem pedido; nao e 0% nem 100%. */
function formatSla(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'sem pedidos';
  return `${value.toFixed(1)}%`;
}

function formatPeriod(period: string): string {
  const [year, month] = period.split('-').map(Number);
  if (!year || !month) return period;
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function DeliveryStatus({ row }: { row: MonthlyHealthReportRow }) {
  if (!row.sent_at) {
    return (
      <span className="text-muted-foreground flex shrink-0 items-center gap-2 text-sm">
        <MailX className="h-4 w-4" />
        Gravado, e-mail pendente
      </span>
    );
  }
  const total = row.recipients?.length ?? 0;
  return (
    <span className="text-muted-foreground flex shrink-0 items-center gap-2 text-sm">
      <CheckCircle2 className="h-4 w-4" />
      Entregue em {new Date(row.sent_at).toLocaleDateString('pt-BR')}
      {total > 0 ? ` (${total})` : ''}
    </span>
  );
}

function ReportRow({ row }: { row: MonthlyHealthReportRow }) {
  const metrics = row.metrics ?? {};
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium capitalize">{formatPeriod(row.period)}</span>
          <Badge variant={STATUS_VARIANT[row.status] ?? 'secondary'}>{row.status}</Badge>
        </div>
        <p className="text-muted-foreground mt-1 text-sm">
          {metrics.total_errors ?? 0} erros · {metrics.total_slow_queries ?? 0} consultas lentas ·{' '}
          {metrics.total_orders ?? 0} pedidos · SLA {formatSla(metrics.sla_compliance_pct)}
        </p>
      </div>
      <DeliveryStatus row={row} />
    </div>
  );
}

function ReportBody({
  rows,
  isLoading,
  isError,
}: {
  rows: MonthlyHealthReportRow[] | undefined;
  isLoading: boolean;
  isError: boolean;
}) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  if (isError) {
    return (
      <p className="text-destructive text-sm">
        Nao foi possivel carregar o historico dos relatorios mensais.
      </p>
    );
  }
  if ((rows?.length ?? 0) === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Nenhum relatorio gerado ainda. O primeiro ciclo roda no dia 1o do proximo mes.
      </p>
    );
  }
  return (
    <div className="divide-y">
      {(rows ?? []).map((row) => (
        <ReportRow key={row.id} row={row} />
      ))}
    </div>
  );
}

export function MonthlyHealthReportHistory() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['monthly-health-reports'],
    queryFn: async (): Promise<MonthlyHealthReportRow[]> => {
      const { data: rows, error } = await supabase
        .from('monthly_health_reports')
        .select('id, period, status, metrics, recipients, sent_at')
        .order('period', { ascending: false })
        .limit(12);
      if (error) throw error;
      return (rows ?? []) as MonthlyHealthReportRow[];
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Relatorio mensal de saude
        </CardTitle>
        <CardDescription>
          Enviado por e-mail a gestao no primeiro dia de cada mes. Situacao: Healthy ate 10 erros,
          Degraded ate 50, Critical acima disso.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ReportBody rows={data} isLoading={isLoading} isError={isError} />
      </CardContent>
    </Card>
  );
}