import { useRef, useState } from 'react';
import { ClipboardCheck, ExternalLink, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useOrderReceipt, useRecordOrderReceipt } from '@/hooks/sicoob/useOrderReceipt';
import {
  EMPTY_DRAFT_LINE,
  buildReceiptLines,
  canReceiveInStatus,
  itemTotals,
  validateReceiptNotes,
  validateReceiptProof,
  type ReceiptDraft,
  type ReceiptDraftLine,
  type ReceiptOrderItem,
} from '@/lib/sicoob/orderReceipt';
import type { OrderReceipt, OrderReceiptData } from '@/services/sicoob/orderReceiptService';
import { askConfirm } from '@/stores/useConfirmDialogStore';
import type { OrderStatus } from '@/types/sicoob/orders';

const FIELDS: ReadonlyArray<{ key: keyof ReceiptDraftLine; label: string }> = [
  { key: 'received', label: 'Recebidas' },
  { key: 'damaged', label: 'Avariadas' },
  { key: 'missing', label: 'Faltantes' },
];

// Outra conferência pode zerar o saldo com o campo já digitado: ele segue visível
// para ser apagado, senão o envio dos demais itens fica travado.
const hasTyped = (draft: ReceiptDraftLine) => Object.values(draft).some(Boolean);

function ItemRow({
  item,
  receipts,
  draft,
  editable,
  onChange,
}: {
  item: ReceiptOrderItem;
  receipts: OrderReceipt[];
  draft: ReceiptDraftLine;
  editable: boolean;
  onChange: (next: ReceiptDraftLine) => void;
}) {
  const totals = itemTotals(
    item,
    receipts.flatMap((receipt) => receipt.lines),
  );
  return (
    <li className="space-y-2 border-b py-3 last:border-0">
      <div>
        <p className="text-sm font-medium">{item.product_name}</p>
        <p className="text-xs text-muted-foreground">
          {item.quantity} no pedido · {totals.received} recebida(s) · {totals.damaged} avariada(s) ·{' '}
          {totals.missing} faltante(s) · {totals.pending} a conferir
        </p>
      </div>
      {editable && (totals.pending > 0 || hasTyped(draft)) && (
        <div className="grid grid-cols-3 gap-2 sm:max-w-md">
          {FIELDS.map(({ key, label }) => (
            <div key={key} className="space-y-1">
              <Label htmlFor={`receipt-${item.id}-${key}`} className="text-xs">
                {label}
                <span className="sr-only"> de {item.product_name}</span>
              </Label>
              <Input
                id={`receipt-${item.id}-${key}`}
                type="number"
                min={0}
                max={totals.pending}
                inputMode="numeric"
                value={draft[key]}
                onChange={(event) => onChange({ ...draft, [key]: event.target.value })}
              />
            </div>
          ))}
        </div>
      )}
    </li>
  );
}

function ReceiptHistory({ data }: { data: OrderReceiptData }) {
  if (data.receipts.length === 0) {
    return <p className="text-xs text-muted-foreground">Nenhuma conferência registrada.</p>;
  }
  const names = new Map(data.items.map((item) => [item.id, item.product_name]));
  return (
    <div className="space-y-2">
      <h4 className="text-sm font-semibold">Conferências registradas</h4>
      <ul className="space-y-2">
        {data.receipts.map((receipt) => (
          <li key={receipt.id} className="space-y-1 rounded border bg-muted/30 p-3 text-xs">
            <p className="font-medium">
              {receipt.received_by_name} ·{' '}
              {new Date(receipt.received_at).toLocaleString('pt-BR', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </p>
            {receipt.lines.map((line) => (
              <p key={line.order_item_id} className="text-muted-foreground">
                {names.get(line.order_item_id) ?? 'Item'}: {line.received_quantity} recebida(s) ·{' '}
                {line.damaged_quantity} avariada(s) · {line.missing_quantity} faltante(s)
              </p>
            ))}
            {receipt.notes && <p>Observação: {receipt.notes}</p>}
            {receipt.proof_url ? (
              <a
                href={receipt.proof_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary underline"
              >
                <ExternalLink className="h-3 w-3" />
                Ver comprovante
              </a>
            ) : (
              <p className="text-muted-foreground">Comprovante indisponível no momento.</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function useReceiptForm(orderId: string, data: OrderReceiptData) {
  const [draft, setDraft] = useState<ReceiptDraft>({});
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const clear = () => {
    setDraft({});
    setNotes('');
    setFile(null);
    setError(null);
    if (fileInput.current) fileInput.current.value = '';
  };
  const record = useRecordOrderReceipt(orderId, data.receipts, clear);

  const submit = async () => {
    const recorded = data.receipts.flatMap((receipt) => receipt.lines);
    const { lines, error: lineError } = buildReceiptLines(data.items, recorded, draft);
    const problem = lineError ?? validateReceiptNotes(lines, notes) ?? validateReceiptProof(file);
    setError(problem);
    if (problem || !file) return;
    const confirmed = await askConfirm({
      title: 'Registrar conferência?',
      description:
        'A conferência não pode ser apagada. Unidades avariadas ou faltantes abrem ocorrência no pedido.',
      confirmLabel: 'Registrar',
    });
    if (confirmed) record.mutate({ lines, notes, file }, { onSuccess: clear });
  };

  return {
    draft,
    setDraft,
    notes,
    setNotes,
    setFile,
    fileInput,
    error,
    submit,
    isPending: record.isPending,
  };
}

function ReceiptFields({ form }: { form: ReturnType<typeof useReceiptForm> }) {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="receipt-notes">Observação (obrigatória se houver divergência)</Label>
        <Textarea
          id="receipt-notes"
          maxLength={2000}
          value={form.notes}
          onChange={(event) => form.setNotes(event.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="receipt-proof">Comprovante (JPEG, PNG ou WebP, até 5 MB)</Label>
        <Input
          id="receipt-proof"
          ref={form.fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => form.setFile(event.target.files?.[0] ?? null)}
        />
      </div>
      {form.error && (
        <p role="alert" className="text-sm text-destructive">
          {form.error}
        </p>
      )}
      <Button onClick={() => void form.submit()} disabled={form.isPending}>
        {form.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {form.isPending ? 'Registrando…' : 'Registrar conferência'}
      </Button>
    </div>
  );
}

function ReceiptForm({
  orderId,
  data,
  editable,
}: {
  orderId: string;
  data: OrderReceiptData;
  editable: boolean;
}) {
  const form = useReceiptForm(orderId, data);
  const recorded = data.receipts.flatMap((receipt) => receipt.lines);
  const showForm = editable && data.items.some((item) => itemTotals(item, recorded).pending > 0);

  return (
    <>
      <ul>
        {data.items.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            receipts={data.receipts}
            draft={form.draft[item.id] ?? EMPTY_DRAFT_LINE}
            editable={showForm}
            onChange={(next) => form.setDraft((current) => ({ ...current, [item.id]: next }))}
          />
        ))}
      </ul>
      {showForm && <ReceiptFields form={form} />}
      <ReceiptHistory data={data} />
    </>
  );
}

function ReceiptStatus({
  loading,
  onRetry,
  message = 'Não foi possível carregar a conferência.',
}: {
  loading: boolean;
  onRetry: () => void;
  message?: string;
}) {
  if (loading) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando conferência…
      </p>
    );
  }
  return (
    <div className="space-y-2" role="alert">
      <p className="text-sm text-destructive">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  );
}

function ReceiptBody({
  orderId,
  orderStatus,
  canManage,
  data,
}: {
  orderId: string;
  orderStatus: OrderStatus;
  canManage: boolean;
  data: OrderReceiptData;
}) {
  if (data.consolidated) {
    return (
      <p className="text-sm text-muted-foreground">
        Este pedido faz parte de um lote consolidado: a conferência é feita no lote.
      </p>
    );
  }
  if (data.items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Este pedido não tem itens para conferir.</p>
    );
  }
  const shipped = canReceiveInStatus(orderStatus);
  return (
    <>
      {!shipped && (
        <p className="text-sm text-muted-foreground">
          A conferência é liberada depois que o pedido é enviado.
        </p>
      )}
      <ReceiptForm orderId={orderId} data={data} editable={canManage && shipped} />
    </>
  );
}

/** SIC-131: conferência por item (recebido, avariado, faltante) do pedido avulso. */
export function OrderReceiptCard(props: {
  orderId: string;
  orderStatus: OrderStatus;
  canManage: boolean;
}) {
  const { data, isLoading, isError, refetch } = useOrderReceipt(props.orderId);
  // Sem as tabelas no banco a conferência não existe: nada a mostrar.
  if (data === null) return null;
  const retry = () => void refetch();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ClipboardCheck className="h-5 w-5" />
          Conferência de recebimento
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {data ? (
          <>
            {/* Falha na releitura não desmonta o formulário: o digitado fica. */}
            {isError && (
              <ReceiptStatus
                loading={false}
                onRetry={retry}
                message="Não foi possível atualizar a conferência."
              />
            )}
            <ReceiptBody {...props} data={data} />
          </>
        ) : (
          <ReceiptStatus loading={isLoading} onRetry={retry} />
        )}
      </CardContent>
    </Card>
  );
}
