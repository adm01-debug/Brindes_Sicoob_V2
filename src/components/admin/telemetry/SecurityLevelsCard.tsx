import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertTriangle, CheckCircle2, HelpCircle, ShieldCheck } from 'lucide-react';
import {
  MIN_DETECTIONS,
  REPEAT_FAILURE_THRESHOLD,
  useSecurityLevels,
  type SecurityLevelsResult,
  type SecurityStatus,
} from '@/hooks/infrastructure/useSecurityLevels';

function StatusBadge({ status }: { status: SecurityStatus }) {
  if (status === 'bom') {
    return (
      <Badge variant="secondary" className="gap-1">
        <CheckCircle2 className="h-3 w-3" /> mitigado
      </Badge>
    );
  }
  if (status === 'atencao') {
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertTriangle className="h-3 w-3" /> detecção sem mitigação
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1">
      <HelpCircle className="h-3 w-3" /> sem amostra suficiente
    </Badge>
  );
}

function Facts({ data }: { data: SecurityLevelsResult }) {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'IPs que geraram detecção', value: String(data.detectedIps) },
    { label: 'Detecções sem bloqueio', value: String(data.unmitigated) },
    {
      label: `IPs reincidentes em falha (>= ${REPEAT_FAILURE_THRESHOLD})`,
      value:
        data.reincidentWithoutBlock > 0
          ? `${data.reincidentIps} · ${data.reincidentWithoutBlock} sem bloqueio`
          : String(data.reincidentIps),
    },
    {
      label: 'Tentativas de login / falhas',
      value:
        data.failureRate === null
          ? `${data.loginAttempts} / ${data.loginFailures}`
          : `${data.loginAttempts} / ${data.loginFailures} (${(data.failureRate * 100).toFixed(1)}%)`,
    },
  ];

  return (
    <ul className="divide-y text-sm">
      {rows.map((row) => (
        <li key={row.label} className="flex items-center justify-between gap-2 py-2">
          <span className="text-muted-foreground">{row.label}</span>
          <span className="font-medium">{row.value}</span>
        </li>
      ))}
    </ul>
  );
}

function Notes({ data }: { data: SecurityLevelsResult }) {
  const blind = data.sources.filter((s) => s.error);

  return (
    <>
      {data.status === 'atencao' && (
        <p className="text-xs text-destructive">
          Existe detecção registrada que não virou bloqueio. Isso é incidente aberto, não “tudo
          normal”: a meta de 4 h só fecha quando a mitigação acontece.
        </p>
      )}
      {data.status === 'sem_dados' && (
        <p className="text-xs text-muted-foreground">
          Menos de {MIN_DETECTIONS} detecções e nenhum IP reincidente no período. Não é prova de
          ausência de ataque — é ausência de registro.
        </p>
      )}
      {blind.length > 0 && (
        <p className="text-xs text-destructive">
          Fonte cega: {blind.map((s) => `${s.table} (${s.error})`).join(' · ')}
        </p>
      )}
    </>
  );
}

function Loading({ height }: { height: string }) {
  return <Skeleton className={height} />;
}

function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-2 text-sm">
      <p className="text-destructive">
        Não foi possível medir agora: {error instanceof Error ? error.message : 'falha desconhecida'}
      </p>
      <Button size="sm" variant="outline" onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  );
}

export function SecurityLevelsCard() {
  const { data, isPending, isError, error, refetch } = useSecurityLevels();
  const retry = () => void refetch();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4" />
          Segurança medida (SLO 4)
        </CardTitle>
        <CardDescription>
          Detecções automáticas de bot e falhas de login dos últimos {data?.windowDays ?? 30} dias.
          Mede cobertura de mitigação — não existe registro do intervalo detecção→bloqueio, então
          tempo de resposta não é afirmado aqui.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending && (
          <div className="space-y-2">
            <Loading height="h-6 w-full" />
            <Loading height="h-6 w-3/4" />
          </div>
        )}
        {isError && <ErrorState error={error} onRetry={retry} />}
        {data && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">
                {data.detections} detecção{data.detections === 1 ? '' : 'ões'} de bot ·{' '}
                {data.mitigated} bloqueada{data.mitigated === 1 ? '' : 's'}
              </span>
              <StatusBadge status={data.status} />
            </div>
            <Facts data={data} />
            <Notes data={data} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}