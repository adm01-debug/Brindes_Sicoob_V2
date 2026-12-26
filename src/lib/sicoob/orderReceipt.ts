/**
 * Regras da conferência de recebimento do pedido avulso (SIC-131). Espelham a
 * RPC `sicoob_record_order_receipt` para a tela não enviar o que o servidor vai
 * recusar; a autoridade continua sendo o banco.
 */
import type { OrderStatus } from '@/types/sicoob/orders';

export interface ReceiptOrderItem {
  id: string;
  product_name: string;
  quantity: number;
}

export interface ReceiptLine {
  order_item_id: string;
  received_quantity: number;
  damaged_quantity: number;
  missing_quantity: number;
}

export interface ReceiptDraftLine {
  received: string;
  damaged: string;
  missing: string;
}

export type ReceiptDraft = Record<string, ReceiptDraftLine | undefined>;

export interface ReceiptPayloadLine {
  order_item_id: string;
  received: number;
  damaged: number;
  missing: number;
}

export interface ReceiptItemTotals {
  received: number;
  damaged: number;
  missing: number;
  pending: number;
}

export const EMPTY_DRAFT_LINE: ReceiptDraftLine = { received: '', damaged: '', missing: '' };

const RECEIPT_STATUSES: readonly OrderStatus[] = [
  'in_transit',
  'logistic',
  'delivered',
  'completed',
];

const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PROOF_MAX_BYTES = 5 * 1024 * 1024;

export function canReceiveInStatus(status: OrderStatus): boolean {
  return RECEIPT_STATUSES.includes(status);
}

export function itemTotals(item: ReceiptOrderItem, lines: ReceiptLine[]): ReceiptItemTotals {
  const totals = { received: 0, damaged: 0, missing: 0 };
  for (const line of lines) {
    if (line.order_item_id !== item.id) continue;
    totals.received += line.received_quantity;
    totals.damaged += line.damaged_quantity;
    totals.missing += line.missing_quantity;
  }
  const accounted = totals.received + totals.damaged + totals.missing;
  return { ...totals, pending: Math.max(item.quantity - accounted, 0) };
}

function toQuantity(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
}

export function buildReceiptLines(
  items: ReceiptOrderItem[],
  recorded: ReceiptLine[],
  draft: ReceiptDraft,
): { lines: ReceiptPayloadLine[]; error: string | null } {
  const lines: ReceiptPayloadLine[] = [];
  for (const item of items) {
    const typed = draft[item.id] ?? EMPTY_DRAFT_LINE;
    const received = toQuantity(typed.received);
    const damaged = toQuantity(typed.damaged);
    const missing = toQuantity(typed.missing);
    if (received === null || damaged === null || missing === null) {
      return { lines: [], error: `${item.product_name}: use números inteiros, sem sinal.` };
    }
    const total = received + damaged + missing;
    if (total === 0) continue;
    const { pending } = itemTotals(item, recorded);
    if (total > pending) {
      return {
        lines: [],
        error: `${item.product_name}: só faltam conferir ${pending} unidade(s).`,
      };
    }
    lines.push({ order_item_id: item.id, received, damaged, missing });
  }
  if (lines.length === 0) {
    return { lines, error: 'Informe a quantidade de ao menos um item.' };
  }
  return { lines, error: null };
}

export function validateReceiptNotes(lines: ReceiptPayloadLine[], notes: string): string | null {
  const divergent = lines.some((line) => line.damaged > 0 || line.missing > 0);
  if (divergent && notes.trim().length < 10) {
    return 'Descreva a divergência com ao menos 10 caracteres.';
  }
  return null;
}

export function validateReceiptProof(file: File | null): string | null {
  if (!file) return 'Anexe o comprovante do recebimento.';
  if (!PROOF_TYPES.includes(file.type)) return 'Envie o comprovante em JPEG, PNG ou WebP.';
  if (file.size > PROOF_MAX_BYTES) return 'O comprovante deve ter no máximo 5 MB.';
  return null;
}
