/**
 * OptimizationRunsPanel
 * --------------------------------------------------------------
 * Histórico das execuções da fila de otimizações (`optimization_queue_runs`).
 * Mostra o que cada rodada fez, o veredito do guardrail e quanto tempo levou.
 */
import { AlertCircle, History, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useOptimizationRuns,
  type OptimizationRun,
} from '@/pages/admin/telemetry/useOptimizationRuns';

const SEM_VALOR = '—';

const ROTULO_DE_STATUS: Record<string, string> = {
  done: 'Concluída',
  failed: 'Falhou',
  skipped: 'Ignorada',
  blocked: 'Bloqueada',
  running: 'Em execução',
};

const ROTULO_DE_GUARDRAIL: Record<string, string> = {
  ok: 'KPIs estáveis',
  regression: 'Piorou (regressão)',
  improvement: 'Melhorou',
  insufficient_data: 'Dados insuficientes',
};

function varianteDoStatus(status: string): 'default' | 'secondary' | 'destructive' {
  if (status === 'done') return 'default';
  if (status === 'failed' || status === 'blocked') return 'destructive';
  return 'secondary';
}

function duracaoLegivel(ms: number | null): string {
  if (ms === null) return SEM_VALOR;
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

function LinhaDeExecucao({ run }: { run: OptimizationRun }) {
  return (
    <li className="space-y-1 rounded-lg border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{run.queue_title ?? 'Item removido da fila'}</span>
        <Badge variant={varianteDoStatus(run.status)}>
          {ROTULO_DE_STATUS[run.status] ?? run.status}
        </Badge>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>{new Date(run.created_at).toLocaleString('pt-BR')}</span>
        <span>Duração: {duracaoLegivel(run.duration_ms)}</span>
        <span>
          Guardrail:{' '}
          {run.guardrail_status
            ? (ROTULO_DE_GUARDRAIL[run.guardrail_status] ?? run.guardrail_status)
            : SEM_VALOR}
        </span>
      </div>
      {run.notes && <p className="text-xs text-muted-foreground">{run.notes}</p>}
    </li>
  );
}

function FalhaDeLeitura({
  mensagem,
  onTentarDeNovo,
}: {
  mensagem: string;
  onTentarDeNovo: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-center text-sm text-destructive"
    >
      <AlertCircle className="h-5 w-5" />
      <p className="font-medium">Não foi possível carregar o histórico: {mensagem}</p>
      <p className="text-xs">
        Isto não é um histórico vazio: a consulta ao banco falhou e nada foi lido.
      </p>
      <Button variant="outline" size="sm" onClick={onTentarDeNovo}>
        Tentar de novo
      </Button>
    </div>
  );
}

function CorpoDoHistorico({ painel }: { painel: ReturnType<typeof useOptimizationRuns> }) {
  if (painel.error) {
    return (
      <FalhaDeLeitura
        mensagem={painel.error instanceof Error ? painel.error.message : 'erro desconhecido'}
        onTentarDeNovo={() => void painel.refetch()}
      />
    );
  }
  if (painel.isLoading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((indice) => (
          <Skeleton key={indice} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    );
  }
  if (painel.runs.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        Nenhuma execução registrada. O histórico é preenchido a cada rodada da fila de otimizações.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {painel.runs.map((run) => (
        <LinhaDeExecucao key={run.id} run={run} />
      ))}
    </ul>
  );
}

export function OptimizationRunsPanel() {
  const painel = useOptimizationRuns();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4" /> Histórico de execuções
          </CardTitle>
          <CardDescription>
            Últimas 50 rodadas da fila de otimizações · atualiza a cada 30s
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          aria-label="Atualizar histórico de execuções"
          onClick={() => void painel.refetch()}
        >
          <RefreshCw className="h-4 w-4" /> Atualizar
        </Button>
      </CardHeader>
      <CardContent>
        <CorpoDoHistorico painel={painel} />
      </CardContent>
    </Card>
  );
}
