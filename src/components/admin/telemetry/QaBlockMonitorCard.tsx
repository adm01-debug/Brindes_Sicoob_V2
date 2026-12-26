/**
 * QaBlockMonitorCard
 * --------------------------------------------------------------
 * "Bloqueios de QA": resultado do monitor de erros (EDG-43: picos de erro de
 * consulta) com histórico das últimas verificações (`qa_block_monitor_runs`) e
 * o botão "Verificar agora". Negação de RLS não aparece aqui: quem alerta é o cron
 * `sicoob-rls-denial-health` (`check_rls_denials`, a cada 15 min).
 */
import { AlertCircle, AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useQaBlockMonitor,
  type QaBlock,
  type QaBlockMonitorRun,
  type QaBlockType,
} from '@/pages/admin/telemetry/useQaBlockMonitor';

const ROTULO_DE_BLOCO: Record<QaBlockType, string> = {
  ERROR_SPIKE: 'Pico de erros',
};

const ROTULO_DE_ORIGEM: Record<QaBlockMonitorRun['trigger'], string> = {
  cron: 'Automática',
  manual: 'Manual',
};

// Erro do PostgREST chega como objeto simples, não como instância de Error.
function mensagemDe(erro: unknown): string {
  return (erro as { message?: string } | null)?.message ?? 'erro desconhecido';
}

// PGRST202: a RPC ainda não existe no banco (front publicado antes da migration).
function mensagemDoDisparo(erro: unknown): string {
  const codigo = (erro as { code?: string } | null)?.code;
  if (codigo === '42501') return 'Apenas o papel dev pode disparar a verificação.';
  if (codigo === 'PGRST202') return 'O monitor de erros ainda não foi ativado no banco.';
  return `Falha ao verificar: ${mensagemDe(erro)}`;
}

function quando(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR');
}

function ListaDeBlocos({ blocos }: { blocos: QaBlock[] }) {
  return (
    <ul className="space-y-2">
      {blocos.map((bloco) => (
        <li
          key={bloco.type}
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-medium">
              {ROTULO_DE_BLOCO[bloco.type] ?? bloco.type}
              {typeof bloco.count === 'number' && (
                <Badge variant="destructive" className="ml-2 text-[10px]">
                  {bloco.count}
                </Badge>
              )}
            </p>
            <p className="text-xs text-muted-foreground">{bloco.message}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function UltimaVerificacao({ run }: { run: QaBlockMonitorRun }) {
  return (
    <div className="space-y-2">
      {run.blocks_count === 0 ? (
        <div className="flex items-center gap-2 text-sm">
          <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
          <Badge className="border-success/30 bg-success/15 text-success">Sem bloqueios</Badge>
        </div>
      ) : (
        <ListaDeBlocos blocos={run.blocks} />
      )}
      <p className="text-xs text-muted-foreground">
        Última verificação: {quando(run.ran_at)} · {ROTULO_DE_ORIGEM[run.trigger]}
      </p>
    </div>
  );
}

function Historico({ runs }: { runs: QaBlockMonitorRun[] }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">Histórico recente</p>
      <ul className="space-y-1">
        {runs.map((run) => (
          <li key={run.id} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5">
              {run.blocks_count === 0 ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
              )}
              {run.blocks_count === 0
                ? 'Sem bloqueios'
                : run.blocks.map((b) => ROTULO_DE_BLOCO[b.type] ?? b.type).join(', ')}
            </span>
            <span className="text-muted-foreground">
              {quando(run.ran_at)} · {ROTULO_DE_ORIGEM[run.trigger]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FalhaDeLeitura({ mensagem, onTentarDeNovo }: { mensagem: string; onTentarDeNovo: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-center text-sm text-destructive"
    >
      <AlertCircle className="h-5 w-5" aria-hidden="true" />
      <p className="font-medium">Não foi possível carregar as verificações: {mensagem}</p>
      <Button variant="outline" size="sm" onClick={onTentarDeNovo}>
        Tentar de novo
      </Button>
    </div>
  );
}

function CorpoDoCard({ historico }: { historico: ReturnType<typeof useQaBlockMonitor>['historico'] }) {
  const runs = historico.data ?? [];
  const [ultima] = runs;
  if (historico.error) {
    return (
      <FalhaDeLeitura
        mensagem={mensagemDe(historico.error)}
        onTentarDeNovo={() => void historico.refetch()}
      />
    );
  }
  if (historico.isLoading) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Carregando verificações">
        {[0, 1, 2].map((indice) => (
          <Skeleton key={indice} className="h-10 w-full rounded-lg" />
        ))}
      </div>
    );
  }
  if (!ultima) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        Nenhuma verificação registrada. Use &quot;Verificar agora&quot; para rodar a primeira.
      </p>
    );
  }
  return (
    <>
      <UltimaVerificacao run={ultima} />
      <Historico runs={runs} />
    </>
  );
}

export function QaBlockMonitorCard() {
  const { historico, verificar } = useQaBlockMonitor();

  const verificarAgora = () =>
    verificar.mutate(undefined, {
      onSuccess: (resultado) =>
        resultado.blocks.length === 0
          ? toast.success('Verificação concluída: sem bloqueios.')
          : toast.warning(`Verificação concluída: ${resultado.blocks.length} bloqueio(s) encontrado(s).`),
      onError: (erro) => toast.error(mensagemDoDisparo(erro)),
    });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Bloqueios de QA
          </CardTitle>
          <CardDescription>
            Pico de erros de consulta nos últimos 5 minutos; roda sozinho a cada 5 minutos
          </CardDescription>
        </div>
        <Button size="sm" onClick={verificarAgora} disabled={verificar.isPending}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${verificar.isPending ? 'animate-spin' : ''}`} />
          {verificar.isPending ? 'Verificando...' : 'Verificar agora'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <CorpoDoCard historico={historico} />
      </CardContent>
    </Card>
  );
}
