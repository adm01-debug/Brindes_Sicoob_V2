import { useMemo, useState } from 'react';
import { AlertTriangle, Clock, Loader2, Plus } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import {
  useOrderIncidents,
  useOpenOrderIncident,
  useTransitionOrderIncident,
  type SicoobOrderIncident,
  type SicoobOrderIncidentEvent,
} from '@/hooks/sicoob/useOrderIncidents';
import {
  allowedIncidentTransitions,
  canReopenIncident,
  incidentCategoryLabel,
  incidentIsGestorOnly,
  incidentSolutionLabel,
  incidentStatusLabel,
  isIncidentOpen,
  type IncidentStatus,
} from '@/lib/sicoob/orderIncidents';
import { askConfirm } from '@/stores/useConfirmDialogStore';
import type { SicoobOrderItem } from '@/types/sicoob/orders';

import { OrderIncidentActionDialog, OrderIncidentDialog } from './OrderIncidentDialog';

const STATUS_VARIANT: Record<IncidentStatus, 'warning' | 'success' | 'destructive' | 'secondary' | 'outline'> = {
  aberta: 'warning',
  em_analise: 'secondary',
  aguardando_cooperado: 'outline',
  resolvida: 'success',
  recusada: 'destructive',
  reaberta: 'warning',
};

const TRANSITION_LABEL: Record<IncidentStatus, string> = {
  aberta: 'Aberta',
  em_analise: 'Iniciar análise',
  aguardando_cooperado: 'Aguardar cooperado',
  resolvida: 'Resolver',
  recusada: 'Recusar',
  reaberta: 'Reabrir',
};

// Transições que exigem solução ou justificativa: abrem o diálogo em vez de confirmar direto.
const NEEDS_DETAILS: IncidentStatus[] = ['resolvida', 'recusada', 'reaberta'];

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function openDays(createdAt: string): number {
  return Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000);
}

function canRunTransition(incident: SicoobOrderIncident, target: IncidentStatus, canManage: boolean, actorId?: string): boolean {
  if (incidentIsGestorOnly(target)) return canManage;
  if (target !== 'reaberta') return true;
  if (!canReopenIncident(incident.resolvido_em)) return false;
  return canManage || incident.aberto_por === actorId;
}

function detailRows(incident: SicoobOrderIncident): string[] {
  return [
    incident.solucao_detalhe ? `Detalhe: ${incident.solucao_detalhe}` : '',
    incident.resolvido_em ? `Resolvida em: ${formatDate(incident.resolvido_em)}` : '',
    incident.discordancia_motivo ? `Recusa: ${incident.discordancia_motivo}` : '',
  ].filter(Boolean);
}

interface IncidentCardProps {
  incident: SicoobOrderIncident;
  item: SicoobOrderItem | undefined;
  timeline: SicoobOrderIncidentEvent[];
  transitions: IncidentStatus[];
  isPending: boolean;
  onTransition: (target: IncidentStatus) => void;
}

function IncidentCard({ incident, item, timeline, transitions, isPending, onTransition }: IncidentCardProps) {
  const evidencias = incident.evidencias ?? [];
  return (
    <Card className="border-[1.5px]">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-mono text-xs">{incident.protocol ?? 'sem protocolo'}</span>
            <Badge variant={STATUS_VARIANT[incident.status]}>{incidentStatusLabel(incident.status)}</Badge>
            <Badge variant="outline">{incidentCategoryLabel(incident.categoria)}</Badge>
            {isIncidentOpen(incident.status) && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />há {openDays(incident.created_at)} dia(s)
              </span>
            )}
          </CardTitle>
          <span className="text-xs text-muted-foreground">{formatDate(incident.created_at)}</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="whitespace-pre-line text-sm">{incident.descricao}</p>

        <div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
          <span>Item: {item ? `${item.product_name} (${item.quantity})` : 'pedido inteiro'}</span>
          <span>Solução: {incidentSolutionLabel(incident.solucao)}</span>
          {detailRows(incident).map((row) => (
            <span key={row} className="sm:col-span-2">{row}</span>
          ))}
        </div>

        {evidencias.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {evidencias.map((url, index) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" className="text-xs text-primary underline">
                Evidência {index + 1}
              </a>
            ))}
          </div>
        )}

        {timeline.length > 0 && (
          <details className="rounded border bg-muted/30 px-3 py-2">
            <summary className="cursor-pointer text-xs font-medium">Histórico ({timeline.length})</summary>
            <ul className="mt-2 space-y-1">
              {timeline.map((event) => (
                <li key={event.id} className="text-xs text-muted-foreground">
                  {formatDate(event.created_at)} — {incidentStatusLabel(event.to_status)}
                  {event.solucao ? ` · ${incidentSolutionLabel(event.solucao)}` : ''}
                  {event.note ? ` · ${event.note}` : ''}
                </li>
              ))}
            </ul>
          </details>
        )}

        {transitions.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {transitions.map((target) => (
              <Button
                key={target}
                size="sm"
                variant={target === 'recusada' ? 'outline' : 'secondary'}
                disabled={isPending}
                onClick={() => onTransition(target)}
              >
                {TRANSITION_LABEL[target]}
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface OrderIncidentsTabProps {
  orderId: string;
  items: SicoobOrderItem[];
  canManage: boolean;
}

export function OrderIncidentsTab({ orderId, items, canManage }: OrderIncidentsTabProps) {
  const { profile } = useAuth();
  const { incidents, events, isLoading, isError, refetch } = useOrderIncidents(orderId);
  const openIncident = useOpenOrderIncident(orderId);
  const transition = useTransitionOrderIncident(orderId);

  const [isOpenDialog, setIsOpenDialog] = useState(false);
  const [action, setAction] = useState<{ incident: SicoobOrderIncident; target: IncidentStatus } | null>(null);

  const eventsByIncident = useMemo(() => {
    const map = new Map<string, SicoobOrderIncidentEvent[]>();
    for (const event of events) {
      const list = map.get(event.incident_id) ?? [];
      list.push(event);
      map.set(event.incident_id, list);
    }
    return map;
  }, [events]);

  const openCount = incidents.filter((incident) => isIncidentOpen(incident.status)).length;
  const itemOptions = items.map((item) => ({ id: item.id, product_name: item.product_name, quantity: item.quantity }));

  const runTransition = async (incident: SicoobOrderIncident, target: IncidentStatus) => {
    if (NEEDS_DETAILS.includes(target)) {
      setAction({ incident, target });
      return;
    }
    const ok = await askConfirm({
      title: `${TRANSITION_LABEL[target]}?`,
      description: `A ocorrência ${incident.protocol ?? ''} passa para "${incidentStatusLabel(target)}".`.trim(),
      confirmLabel: TRANSITION_LABEL[target],
    });
    if (!ok) return;
    transition.mutate({ incidentId: incident.id, toStatus: target });
  };

  const visibleTransitions = (incident: SicoobOrderIncident): IncidentStatus[] =>
    allowedIncidentTransitions(incident.status).filter(
      (target) => canRunTransition(incident, target, canManage, profile?.id),
    );

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />Carregando ocorrências…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-3 py-6">
        <p className="text-sm text-destructive">Não foi possível carregar as ocorrências deste pedido.</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>Tentar novamente</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Ocorrências do pedido</h3>
          <p className="text-xs text-muted-foreground">
            {incidents.length === 0
              ? 'Avaria, falta, troca ou divergência registrada aqui gera protocolo e histórico.'
              : `${incidents.length} registrada(s) · ${openCount} em aberto`}
          </p>
        </div>
        <Button size="sm" onClick={() => setIsOpenDialog(true)} disabled={openIncident.isPending}>
          <Plus className="h-4 w-4" />Registrar ocorrência
        </Button>
      </div>

      {incidents.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <AlertTriangle className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium">Nenhuma ocorrência registrada</p>
            <p className="max-w-md text-xs text-muted-foreground">
              Use o botão acima quando o material chegar avariado, faltando, trocado ou fora da especificação aprovada.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {incidents.map((incident) => (
            <IncidentCard
              key={incident.id}
              incident={incident}
              item={items.find((row) => row.id === incident.order_item_id)}
              timeline={eventsByIncident.get(incident.id) ?? []}
              transitions={visibleTransitions(incident)}
              isPending={transition.isPending}
              onTransition={(target) => void runTransition(incident, target)}
            />
          ))}
        </div>
      )}

      <OrderIncidentDialog
        open={isOpenDialog}
        onOpenChange={setIsOpenDialog}
        items={itemOptions}
        isPending={openIncident.isPending}
        onSubmit={(input) => {
          openIncident.mutate(input, { onSuccess: () => setIsOpenDialog(false) });
        }}
      />

      <OrderIncidentActionDialog
        open={Boolean(action)}
        onOpenChange={(next) => { if (!next) setAction(null); }}
        incident={action?.incident ?? null}
        targetStatus={action?.target ?? null}
        isPending={transition.isPending}
        onSubmit={(input) => {
          if (!action) return;
          transition.mutate(
            { incidentId: action.incident.id, toStatus: action.target, solucao: input.solucao, note: input.note },
            { onSuccess: () => setAction(null) },
          );
        }}
      />
    </div>
  );
}