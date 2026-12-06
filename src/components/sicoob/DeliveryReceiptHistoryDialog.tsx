/**
 * Prova do recebimento de um item do lote: a lista de eventos imutáveis
 * gravados pela RPC `record_sicoob_delivery_receipt`.
 */
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  useDeliveryReceiptEvents,
  type DeliveryReceiptEvent,
} from '@/hooks/sicoob/useDeliveryReceiptEvents';

function dataHora(valor: string): string {
  return format(new Date(valor), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
}

function LinhaRecebimento({ evento }: { evento: DeliveryReceiptEvent }) {
  return (
    <div className="space-y-1 border-b border-border/50 py-3 text-sm last:border-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{evento.received_by_name}</span>
        <span className="text-xs text-muted-foreground">{dataHora(evento.received_at)}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        {evento.received_quantity} recebida(s) · {evento.damaged_quantity} avariada(s) ·{' '}
        {evento.missing_quantity} faltante(s)
      </p>
      {evento.notes?.trim() && <p className="text-xs">Observação: {evento.notes}</p>}
    </div>
  );
}

function CorpoHistorico({ allocationId }: { allocationId: string | null }) {
  const { data, isLoading, isError, error } = useDeliveryReceiptEvents(allocationId);
  if (isLoading) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando recebimentos…
      </p>
    );
  }
  if (isError) {
    return (
      <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        Não foi possível carregar o histórico
        {error instanceof Error ? `: ${error.message}` : null}
      </p>
    );
  }
  const eventos = data ?? [];
  if (eventos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Nenhum recebimento registrado para este item</p>
    );
  }
  return (
    <ScrollArea className="max-h-[360px] pr-3">
      {eventos.map((evento) => (
        <LinhaRecebimento key={evento.id} evento={evento} />
      ))}
    </ScrollArea>
  );
}

export function DeliveryReceiptHistoryDialog({
  allocationId,
  itemName,
  onClose,
}: {
  allocationId: string | null;
  itemName: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={Boolean(allocationId)}
      onOpenChange={(aberto) => {
        if (!aberto) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Histórico de recebimento</DialogTitle>
          <DialogDescription>
            {itemName} — cada lançamento é um evento imutável, com quem recebeu e quando.
          </DialogDescription>
        </DialogHeader>
        <CorpoHistorico allocationId={allocationId} />
      </DialogContent>
    </Dialog>
  );
}
