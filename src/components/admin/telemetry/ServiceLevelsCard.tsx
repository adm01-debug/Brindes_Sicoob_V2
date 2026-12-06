import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Activity, AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import { SLO_LIMITS, useServiceLevels, type SlosMetric } from '@/hooks/infrastructure/useServiceLevels';

const LABEL: Record<string, string> = {
  LCP: 'LCP (maior conteúdo)',
  INP: 'INP (resposta ao clique)',
  CLS: 'CLS (deslocamento)',
  TTFB: 'TTFB (primeiro byte)',
};

function StatusBadge({ status }: { status: SlosMetric['status'] }) {
  if (status === 'bom') {
    return (
      <Badge variant="secondary" className="gap-1">
        <CheckCircle2 className="h-3 w-3" /> dentro da meta
      </Badge>
    );
  }
  if (status === 'atencao') {
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertTriangle className="h-3 w-3" /> acima da meta
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1">
      <HelpCircle className="h-3 w-3" /> sem amostra suficiente
    </Badge>
  );
}

export function ServiceLevelsCard() {
  const { data, isPending, isError, error, refetch } = useServiceLevels();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="h-4 w-4" />
          Níveis de serviço medidos
        </CardTitle>
        <CardDescription>
          p75 dos últimos {data?.windowDays ?? 30} dias, medido no navegador real dos usuários
          (não é meta declarada: é o que aconteceu).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="space-y-2">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-6 w-2/3" />
          </div>
        ) : isError ? (
          <div role="alert" className="space-y-2 text-sm">
            <p className="text-destructive">
              Não foi possível medir agora: {error instanceof Error ? error.message : 'falha desconhecida'}
            </p>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : data.samples === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma medição de Web Vitals no período. Isso não significa “tudo bom”: significa que o
            navegador não enviou amostra.
          </p>
        ) : (
          <div className="space-y-3">
            <ul className="divide-y">
              {data.metrics.map((m) => (
                <li key={m.metric} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span className="font-medium">{LABEL[m.metric] ?? m.metric}</span>
                  <span className="text-muted-foreground">
                    p75 {m.p75 ?? '—'}
                    {SLO_LIMITS[m.metric].unit} · p95 {m.p95 ?? '—'}
                    {SLO_LIMITS[m.metric].unit} · {m.samples} amostra{m.samples === 1 ? '' : 's'} · meta ≤{' '}
                    {SLO_LIMITS[m.metric].good}
                    {SLO_LIMITS[m.metric].unit}
                  </span>
                  <StatusBadge status={m.status} />
                </li>
              ))}
            </ul>
            {data.metrics.some((m) => m.status === 'sem_dados') && (
              <p className="text-xs text-muted-foreground">
                Métricas com “sem amostra suficiente” não dizem que estão boas — dizem que faltam
                medições para afirmar.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
