/**
 * UsageEventsPanel
 * --------------------------------------------------------------
 * Mostra os eventos de uso do produto (`telemetry_logs`) dos últimos 7 dias:
 * quantas vezes cada ação de negócio aconteceu e as últimas ocorrências.
 * Separado dos painéis de `telemetry_events`, que guardam sinal técnico.
 */
import { AlertCircle, Activity, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  useUsageEvents,
  LIMITE_DE_LINHAS,
  type UsageEvent,
  type UsageEventCount,
} from '@/pages/admin/telemetry/useUsageEvents';

const SEM_VALOR = '—';
const ULTIMOS = 20;

/** Nome legível para os eventos que o front registra hoje. */
const ROTULO_DE_EVENTO: Record<string, string> = {
  orcamento_criado: 'Orçamento criado',
  recompra_iniciada: 'Recompra iniciada',
};

function rotuloDoEvento(nome: string): string {
  return ROTULO_DE_EVENTO[nome] ?? nome;
}

function dataLegivel(iso: string): string {
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? SEM_VALOR : data.toLocaleString('pt-BR');
}

function Contagens({ contagens }: { contagens: UsageEventCount[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {contagens.map((item) => (
        <Badge key={item.event_name} variant="outline" className="gap-1.5 text-xs">
          {rotuloDoEvento(item.event_name)}
          <span className="font-semibold tabular-nums">{item.total}</span>
        </Badge>
      ))}
    </div>
  );
}

function LinhaDeEvento({ evento }: { evento: UsageEvent }) {
  return (
    <tr className="border-b border-border/30">
      <td className="p-2 text-sm">{rotuloDoEvento(evento.event_name)}</td>
      <td className="p-2 text-xs text-muted-foreground">{evento.page_path ?? SEM_VALOR}</td>
      <td className="whitespace-nowrap p-2 text-xs text-muted-foreground">
        {dataLegivel(evento.created_at)}
      </td>
    </tr>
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
      <p className="font-medium">Não foi possível carregar os eventos de uso: {mensagem}</p>
      <p className="text-xs">
        Isto não é uma lista vazia: a consulta ao banco falhou e nada foi lido.
      </p>
      <Button variant="outline" size="sm" onClick={onTentarDeNovo}>
        Tentar de novo
      </Button>
    </div>
  );
}

function CorpoDoPainel({ gestao }: { gestao: ReturnType<typeof useUsageEvents> }) {
  if (gestao.isLoading) {
    return <p className="py-4 text-xs text-muted-foreground">Carregando eventos de uso…</p>;
  }
  if (gestao.eventos.length === 0) {
    return (
      <div className="py-6 text-center text-muted-foreground">
        <Activity className="mx-auto mb-2 h-8 w-8 opacity-30" />
        <p className="text-sm font-medium">Nenhum evento de uso nos últimos {gestao.dias} dias</p>
        <p className="mt-1 text-xs">
          A tabela é alimentada quando alguém cria um orçamento ou inicia uma recompra.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <Contagens contagens={gestao.contagens} />
      {gestao.truncado && (
        <p className="text-[11px] text-muted-foreground">
          Amostra limitada às {LIMITE_DE_LINHAS} ocorrências mais recentes: as contagens acima podem
          estar subestimadas.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="p-2 text-left text-xs font-medium text-muted-foreground">Ação</th>
              <th className="p-2 text-left text-xs font-medium text-muted-foreground">Tela</th>
              <th className="p-2 text-left text-xs font-medium text-muted-foreground">Quando</th>
            </tr>
          </thead>
          <tbody>
            {gestao.eventos.slice(0, ULTIMOS).map((evento) => (
              <LinhaDeEvento key={evento.id} evento={evento} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function UsageEventsPanel() {
  const gestao = useUsageEvents();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="h-4 w-4" />
          Uso do produto (últimos {gestao.dias} dias)
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void gestao.refetch()}
          aria-label="Atualizar eventos de uso"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </CardHeader>
      <CardContent>
        {gestao.error ? (
          <FalhaDeLeitura
            mensagem={gestao.error instanceof Error ? gestao.error.message : 'erro desconhecido'}
            onTentarDeNovo={() => void gestao.refetch()}
          />
        ) : (
          <CorpoDoPainel gestao={gestao} />
        )}
      </CardContent>
    </Card>
  );
}
