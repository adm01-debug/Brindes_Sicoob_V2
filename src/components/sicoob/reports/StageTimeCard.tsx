/**
 * SIC-123 — card de tempo por etapa do pedido no painel de KPIs.
 */
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Clock } from 'lucide-react';
import { formatarDuracao } from '@/lib/sicoob/stageMetrics';
import { useStageMetrics } from '@/hooks/sicoob/useStageMetrics';
import type { DateRange } from 'react-day-picker';

const ROTULOS: Record<string, string> = {
  draft: 'Rascunho',
  pending: 'Pendente',
  waiting_approval: 'Aguardando aprovação',
  escalated_to_board: 'Escalado à Diretoria',
  confirmed: 'Confirmado',
  logistic: 'Logística',
  in_production: 'Em produção',
  in_separation: 'Em separação',
  in_transit: 'Em trânsito',
  delivered: 'Entregue',
  rejected: 'Rejeitado',
};

function CorpoDoCard({ date }: { date: DateRange | undefined }) {
  const { data, isLoading, error } = useStageMetrics(date?.from ?? null, date?.to ?? null);
  if (isLoading) return <p className="text-sm text-muted-foreground">Calculando tempos por etapa…</p>;
  if (error) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : 'Não foi possível carregar o histórico.'}
      </p>
    );
  }
  if (!data || data.etapas.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma transição de status no período.</p>;
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {data.pedidosMedidos} pedido(s) com histórico · ciclo médio{' '}
        {formatarDuracao(data.cicloTotalMedioHoras)} · mediana{' '}
        {formatarDuracao(data.cicloTotalMedianoHoras)}
      </p>
      <ul className="space-y-2">
        {data.etapas.map((etapa) => (
          <li key={etapa.status} className="flex items-center justify-between text-sm">
            <span>{ROTULOS[etapa.status] ?? etapa.status}</span>
            <span className="text-muted-foreground">
              {formatarDuracao(etapa.mediaHoras)} · {etapa.amostras} amostra(s)
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StageTimeCard({ date }: { date: DateRange | undefined }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" /> Tempo por etapa
        </CardTitle>
        <CardDescription>
          Duração média de cada status no período, derivada do histórico de transições.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <CorpoDoCard date={date} />
      </CardContent>
    </Card>
  );
}
