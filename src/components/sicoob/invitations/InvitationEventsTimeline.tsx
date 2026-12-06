/**
 * Trilha de auditoria do convite: quem emitiu, quem aceitou, quem revogou.
 * A consulta só sai quando o bloco é aberto — são dezenas de convites por tela.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  INVITATION_EVENTS_KEY,
  listInvitationEvents,
  type InvitationEventRow,
} from '@/services/sicoob/invitationEventsService';

const ACTION_LABELS: Record<string, string> = {
  issued: 'Convite emitido',
  superseded: 'Convite substituído por um novo',
  accepted: 'Convite aceito',
  revoked: 'Convite revogado',
  access_revoked: 'Acesso encerrado',
};

function dataHora(valor: string): string {
  return new Date(valor).toLocaleString('pt-BR');
}

function LinhaEvento({ evento }: { evento: InvitationEventRow }) {
  return (
    <li className="border-b border-border/50 py-2 last:border-0">
      <p className="text-sm font-medium">{ACTION_LABELS[evento.action] ?? evento.action}</p>
      <p className="text-xs text-muted-foreground">
        {evento.actor_name} · {dataHora(evento.created_at)}
        {evento.target_name ? ` · sobre ${evento.target_name}` : ''}
      </p>
    </li>
  );
}

function CorpoTrilha({ invitationId, aberto }: { invitationId: string; aberto: boolean }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [INVITATION_EVENTS_KEY, invitationId],
    enabled: aberto,
    queryFn: () => listInvitationEvents(invitationId),
  });

  if (isLoading) {
    return (
      <div className="space-y-2 pt-2">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    );
  }
  if (isError) {
    return (
      <Alert variant="destructive" className="mt-2">
        <AlertDescription className="flex flex-wrap items-center gap-2">
          <span>
            Não foi possível carregar a trilha
            {error instanceof Error ? `: ${error.message}` : null}
          </span>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  const eventos = data ?? [];
  if (eventos.length === 0) {
    return (
      <p className="pt-2 text-sm text-muted-foreground">
        Nenhum evento registrado para este convite
      </p>
    );
  }
  return (
    <ul className="pt-1">
      {eventos.map((evento) => (
        <LinhaEvento key={evento.id} evento={evento} />
      ))}
    </ul>
  );
}

export function InvitationEventsTimeline({ invitationId }: { invitationId: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <Collapsible open={aberto} onOpenChange={setAberto}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs">
          {aberto ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
          Ver trilha de auditoria
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <CorpoTrilha invitationId={invitationId} aberto={aberto} />
      </CollapsibleContent>
    </Collapsible>
  );
}
