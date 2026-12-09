import { Fragment, useEffect, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  useNotificationWebhookLogs,
  type NotificationWebhook,
  type NotificationWebhookLog,
} from "@/hooks/useNotificationWebhooks";
import { rotuloDeStatus } from "@/lib/notification-webhooks";

const PAGE_SIZE = 20;

function formatarData(valor: string | null): string {
  return valor ? format(new Date(valor), "dd/MM/yyyy HH:mm:ss", { locale: ptBR }) : "—";
}

function LogDetalhe({ log }: { log: NotificationWebhookLog }) {
  return (
    <div className="grid gap-3 md:grid-cols-2 text-xs">
      <div>
        <div className="font-medium mb-1">Corpo enviado</div>
        <pre className="max-h-56 overflow-auto rounded bg-muted p-2 whitespace-pre-wrap break-all">
          {JSON.stringify(log.payload, null, 2)}
        </pre>
      </div>
      <div>
        <div className="font-medium mb-1">Resposta do destino (até 2 KB)</div>
        <pre className="max-h-56 overflow-auto rounded bg-muted p-2 whitespace-pre-wrap break-all">
          {log.response_body || "(sem corpo)"}
        </pre>
      </div>
    </div>
  );
}

function LogLinha({ log, aberto, onToggle }: { log: NotificationWebhookLog; aberto: boolean; onToggle: () => void }) {
  return (
    <Fragment>
      <TableRow className="cursor-pointer" onClick={onToggle} data-testid="webhook-log-linha">
        <TableCell className="w-6">
          <button
            type="button"
            className="rounded p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-expanded={aberto}
            aria-label={aberto ? "Recolher detalhes da entrega" : "Expandir detalhes da entrega"}
            onClick={(e) => { e.stopPropagation(); onToggle(); }}
          >
            {aberto ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>
        </TableCell>
        <TableCell className="text-xs whitespace-nowrap">{formatarData(log.created_at)}</TableCell>
        <TableCell className="font-mono text-xs">{log.event_type}</TableCell>
        <TableCell>
          <Badge variant={log.success ? "secondary" : "destructive"} className="text-[10px]">
            {rotuloDeStatus(log.status_code, log.success)}
          </Badge>
        </TableCell>
        <TableCell className="text-xs">{log.attempt_number ?? 1}</TableCell>
        <TableCell className="text-xs">{log.duration_ms === null ? "—" : `${log.duration_ms} ms`}</TableCell>
      </TableRow>
      {aberto && (
        <TableRow>
          <TableCell colSpan={6}><LogDetalhe log={log} /></TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}

type ConsultaDeLogs = ReturnType<typeof useNotificationWebhookLogs>;

function LogsCarregando() {
  return (
    <div className="space-y-2" data-testid="webhook-logs-carregando">
      <Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-full" />
    </div>
  );
}

function LogsComErro({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="rounded border border-destructive/30 bg-destructive/5 p-3 text-sm" role="alert">
      <p className="text-destructive">Não foi possível carregar as entregas: {error instanceof Error ? error.message : "erro desconhecido"}</p>
      <Button size="sm" variant="outline" className="mt-2" onClick={onRetry}>Tentar de novo</Button>
    </div>
  );
}

interface TabelaProps {
  dados: NonNullable<ConsultaDeLogs["data"]>;
  page: number;
  carregando: boolean;
  aberto: string | null;
  onAbrir: (id: string | null) => void;
  onPagina: (page: number) => void;
}

function TabelaDeLogs({ dados, page, carregando, aberto, onAbrir, onPagina }: TabelaProps) {
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-6" />
            <TableHead>Quando</TableHead>
            <TableHead>Evento</TableHead>
            <TableHead>Resultado</TableHead>
            <TableHead>Tentativa</TableHead>
            <TableHead>Duração</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {dados.logs.map((log) => (
            <LogLinha key={log.id} log={log} aberto={aberto === log.id} onToggle={() => onAbrir(aberto === log.id ? null : log.id)} />
          ))}
        </TableBody>
      </Table>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{dados.totalCount} {dados.totalCount === 1 ? "tentativa" : "tentativas"}</span>
        <div className="flex items-center gap-2">
          {carregando && <Loader2 className="h-3 w-3 animate-spin" />}
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPagina(page - 1)}>Anterior</Button>
          <span>{page} / {dados.totalPages}</span>
          <Button size="sm" variant="outline" disabled={page >= dados.totalPages} onClick={() => onPagina(page + 1)}>Próxima</Button>
        </div>
      </div>
    </>
  );
}

interface ConteudoProps extends Omit<TabelaProps, "dados" | "carregando"> {
  consulta: ConsultaDeLogs;
  somenteFalhas: boolean;
}

function ConteudoDosLogs({ consulta, somenteFalhas, ...tabela }: ConteudoProps) {
  if (consulta.isLoading) return <LogsCarregando />;
  if (consulta.isError) return <LogsComErro error={consulta.error} onRetry={() => void consulta.refetch()} />;
  if (!consulta.data || consulta.data.logs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-6 text-center">
        {somenteFalhas ? "Nenhuma entrega com falha." : "Nenhuma entrega registrada. Use “Testar” para gerar a primeira."}
      </p>
    );
  }
  return <TabelaDeLogs dados={consulta.data} carregando={consulta.isFetching} {...tabela} />;
}

interface Props {
  destino: NotificationWebhook | null;
  onClose: () => void;
}

export function NotificationWebhookLogsDialog({ destino, onClose }: Props) {
  const [somenteFalhas, setSomenteFalhas] = useState(false);
  const [page, setPage] = useState(1);
  const [aberto, setAberto] = useState<string | null>(null);

  useEffect(() => {
    setSomenteFalhas(false);
    setPage(1);
    setAberto(null);
  }, [destino?.id]);

  const consulta = useNotificationWebhookLogs({ webhookId: destino?.id ?? null, somenteFalhas, page, pageSize: PAGE_SIZE });

  const alternarFiltro = (falhas: boolean) => {
    setSomenteFalhas(falhas);
    setPage(1);
    setAberto(null);
  };

  return (
    <Dialog open={destino !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Entregas de {destino?.name}</DialogTitle>
          <DialogDescription>
            Uma linha por tentativa, da mais recente para a mais antiga. Guardadas por 90 dias.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Button size="sm" variant={somenteFalhas ? "outline" : "default"} onClick={() => alternarFiltro(false)}>Todas</Button>
          <Button size="sm" variant={somenteFalhas ? "default" : "outline"} onClick={() => alternarFiltro(true)}>Falhas</Button>
        </div>
        <ConteudoDosLogs consulta={consulta} somenteFalhas={somenteFalhas} page={page} aberto={aberto} onAbrir={setAberto} onPagina={setPage} />
      </DialogContent>
    </Dialog>
  );
}
