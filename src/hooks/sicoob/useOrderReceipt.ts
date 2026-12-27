import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { orderIncidentsKeys } from '@/hooks/sicoob/useOrderIncidents';
import type { ReceiptPayloadLine } from '@/lib/sicoob/orderReceipt';
import { sicoobDocumentIngestService } from '@/services/sicoob/documentIngestService';
import {
  sicoobOrderReceiptService,
  type OrderReceipt,
} from '@/services/sicoob/orderReceiptService';

const ORDER_RECEIPT_KEY = 'sicoob_order_receipt';

interface ReceiptInput {
  lines: ReceiptPayloadLine[];
  notes: string;
  file: File;
}

export function useOrderReceipt(orderId: string) {
  return useQuery({
    queryKey: [ORDER_RECEIPT_KEY, orderId],
    queryFn: () => sicoobOrderReceiptService.load(orderId),
    enabled: Boolean(orderId),
  });
}

function successMessage(lines: ReceiptPayloadLine[]): string {
  return lines.some((line) => line.damaged > 0 || line.missing > 0)
    ? 'Conferência registrada. As divergências viraram ocorrências do pedido.'
    : 'Conferência registrada.';
}

/**
 * Repetir o envio depois de uma falha reaproveita o arquivo já inspecionado e a
 * mesma chave: resposta perdida não vira conferência em dobro.
 */
function useReceiptSender(orderId: string) {
  const uploaded = useRef<{ file: File; documentId: string } | null>(null);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  // Todas as chaves ainda sem resposta: corrigir o formulário gera chave nova,
  // mas o envio anterior pode ter sido gravado.
  const sentKeys = useRef(new Set<string>());

  return {
    async send(input: ReceiptInput) {
      if (uploaded.current?.file !== input.file) {
        const document = await sicoobDocumentIngestService.ingest(
          orderId,
          'delivery_proof',
          input.file,
        );
        uploaded.current = { file: input.file, documentId: document.documentId };
      }
      const { documentId } = uploaded.current;
      const signature = JSON.stringify([documentId, input.lines, input.notes.trim()]);
      if (attempt.current?.signature !== signature) {
        attempt.current = { signature, key: crypto.randomUUID() };
      }
      sentKeys.current.add(attempt.current.key);
      return sicoobOrderReceiptService.record({
        orderId,
        idempotencyKey: attempt.current.key,
        documentId,
        lines: input.lines,
        notes: input.notes,
      });
    },
    wasSent: (key: string) => sentKeys.current.has(key),
    reset() {
      uploaded.current = null;
      attempt.current = null;
      sentKeys.current.clear();
    },
  };
}

export function useRecordOrderReceipt(
  orderId: string,
  receipts: OrderReceipt[],
  onRecovered: () => void,
) {
  const queryClient = useQueryClient();
  const sender = useReceiptSender(orderId);
  const mutation = useMutation({
    mutationFn: sender.send,
    onSuccess: (_, input) => {
      sender.reset();
      toast.success(successMessage(input.lines));
    },
    onError: (error: unknown) => {
      toast.error('Não foi possível registrar a conferência.', {
        description: error instanceof Error ? error.message : undefined,
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [ORDER_RECEIPT_KEY, orderId] });
      queryClient.invalidateQueries({ queryKey: orderIncidentsKeys.byOrder(orderId) });
    },
  });

  // Gravou mas a resposta se perdeu: a releitura traz a chave do envio. Sem
  // limpar o formulário, um novo clique poderia registrar o restante em dobro.
  useEffect(() => {
    if (mutation.isPending) return;
    if (!receipts.some((receipt) => sender.wasSent(receipt.idempotency_key))) return;
    sender.reset();
    onRecovered();
    toast.success('A conferência foi registrada, apesar da falha na resposta.');
  }, [receipts, mutation.isPending, sender, onRecovered]);

  return mutation;
}
