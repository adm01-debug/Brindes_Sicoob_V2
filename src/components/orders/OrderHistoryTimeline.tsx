import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { History, Clock, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  DOSSIER_SOURCE_LABELS,
  loadOrderDossier,
  sourceList,
  type DossierEvent,
  type DossierSource,
  type OrderDossier,
} from '@/services/sicoob/orderDossierService';

interface OrderHistoryTimelineProps {
  orderId: string;
}

function LoadFailure({ failed, onRetry }: { failed: DossierSource[]; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
      <AlertCircle className="h-4 w-4" />
      <span className="flex-1">
        Não foi possível carregar{failed.length > 0 ? `: ${sourceList(failed)}` : ' o histórico'}.
      </span>
      <Button variant="outline" size="sm" onClick={onRetry}>Tentar novamente</Button>
    </div>
  );
}

function TimelineEvent({ event }: { event: DossierEvent }) {
  return (
    <div className="relative flex gap-4 pl-9">
      <div className="absolute left-0 h-7 w-7 rounded-full bg-background border-2 border-primary flex items-center justify-center">
        <Clock className="h-3 w-3 text-primary" />
      </div>
      <div className="flex-1 pb-4">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-bold text-foreground">
            {event.title}
          </span>
          <span className="text-[10px] text-muted-foreground whitespace-nowrap">
            {format(new Date(event.at), "dd MMM yyyy, HH:mm", { locale: ptBR })}
          </span>
        </div>
        {event.detail && (
          <p className="text-xs text-muted-foreground border-l-2 border-muted pl-2 py-1">
            {event.detail}
          </p>
        )}
        <p className="text-[10px] text-muted-foreground">
          {DOSSIER_SOURCE_LABELS[event.source]}
          {event.actor && ` · ${event.actor}`}
        </p>
      </div>
    </div>
  );
}

function TimelineEvents({ events, incomplete }: { events: DossierEvent[]; incomplete: boolean }) {
  return (
    <div className="relative space-y-4">
      <div className="absolute left-3.5 top-2 bottom-2 w-0.5 bg-muted" />
      {events.map((event) => <TimelineEvent key={`${event.source}-${event.id}`} event={event} />)}
      {events.length === 0 && (
        <p className="text-xs text-muted-foreground py-4 text-center">
          {incomplete ? 'Nenhum evento nas fontes carregadas.' : 'Nenhum evento registrado no histórico.'}
        </p>
      )}
    </div>
  );
}

function QuoteOrigin({ quote }: { quote: OrderDossier['quote'] }) {
  if (!quote) return null;
  return (
    <p className="text-xs text-muted-foreground">
      Proposta de origem: {quote.number}
      {quote.version ? ` (versão ${quote.version})` : ''}
    </p>
  );
}

function DossierBody({ dossier, onRetry }: { dossier: OrderDossier; onRetry: () => void }) {
  const { events, failed, restricted } = dossier;
  return (
    <>
      {failed.length > 0 && <LoadFailure failed={failed} onRetry={onRetry} />}
      {restricted.length > 0 && (
        <p className="text-[10px] text-muted-foreground">
          Não incluídos para o seu perfil: {sourceList(restricted)}.
        </p>
      )}
      <TimelineEvents events={events} incomplete={failed.length > 0} />
    </>
  );
}

export function OrderHistoryTimeline({ orderId }: OrderHistoryTimelineProps) {
  // O prefixo `sicoob_order_history` faz a mudança de status invalidar a linha do tempo.
  const { data: dossier, isLoading, refetch } = useQuery({
    queryKey: ['sicoob_order_history', orderId, 'dossier'],
    queryFn: () => loadOrderDossier(orderId),
    enabled: !!orderId,
    refetchOnMount: 'always',
  });

  if (isLoading) return <div className="p-4 text-center text-sm text-muted-foreground">Carregando histórico...</div>;

  const retry = () => void refetch();

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <History className="h-4 w-4" /> Linha do tempo do pedido
        </CardTitle>
        <QuoteOrigin quote={dossier?.quote ?? null} />
      </CardHeader>
      <CardContent className="space-y-4">
        {dossier ? <DossierBody dossier={dossier} onRetry={retry} /> : <LoadFailure failed={[]} onRetry={retry} />}
      </CardContent>
    </Card>
  );
}
