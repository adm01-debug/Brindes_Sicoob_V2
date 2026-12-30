/** Conferência de recebimento do pedido avulso (SIC-131). */
import { supabase } from '@/integrations/supabase/client';
import { untypedFrom } from '@/lib/supabase-untyped';
import type { ReceiptLine, ReceiptOrderItem, ReceiptPayloadLine } from '@/lib/sicoob/orderReceipt';

const PROOF_BUCKET = 'sicoob-order-documents';
const PROOF_URL_SECONDS = 10 * 60;
// Tabela que a migration ainda não criou: PostgREST (PGRST205) ou Postgres (42P01).
const MISSING_TABLE_CODES = new Set(['PGRST205', '42P01']);
const isMissingTable = (error: unknown) =>
  MISSING_TABLE_CODES.has((error as { code?: string } | null)?.code ?? '');

interface ReceiptRow {
  id: string;
  order_id: string;
  idempotency_key: string;
  proof_path: string;
  notes: string | null;
  received_by: string;
  received_at: string;
}

type ReceiptItemRow = ReceiptLine & { receipt_id: string; order_id: string };

export interface OrderReceipt {
  id: string;
  idempotency_key: string;
  notes: string | null;
  received_at: string;
  received_by_name: string;
  proof_url: string | null;
  lines: ReceiptLine[];
}

export interface OrderReceiptData {
  consolidated: boolean;
  items: ReceiptOrderItem[];
  receipts: OrderReceipt[];
}

async function loadNames(userIds: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (userIds.length === 0) return names;
  // Perfil de outra pessoa pode ser negado pela RLS: o nome é complemento, a
  // prova do recebimento não depende dele.
  const { data } = await supabase
    .from('profiles')
    .select('user_id, full_name')
    .in('user_id', userIds);
  for (const profile of data ?? []) {
    if (profile.full_name) names.set(profile.user_id, profile.full_name);
  }
  return names;
}

async function loadProofUrls(paths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (paths.length === 0) return urls;
  const { data } = await supabase.storage
    .from(PROOF_BUCKET)
    .createSignedUrls(paths, PROOF_URL_SECONDS);
  for (const signed of data ?? []) {
    if (signed.path && signed.signedUrl) urls.set(signed.path, signed.signedUrl);
  }
  return urls;
}

export const sicoobOrderReceiptService = {
  /** `null`: o banco ainda não tem a conferência (migration por aplicar). */
  async load(orderId: string): Promise<OrderReceiptData | null> {
    const [order, items, receipts, lines] = await Promise.all([
      supabase.from('sicoob_orders').select('consolidation_id').eq('id', orderId).maybeSingle(),
      supabase
        .from('sicoob_order_items')
        .select('id, product_name, quantity')
        .eq('order_id', orderId)
        .order('created_at', { ascending: true }),
      untypedFrom<ReceiptRow>('sicoob_order_receipts')
        .select('id, order_id, idempotency_key, proof_path, notes, received_by, received_at')
        .eq('order_id', orderId)
        .order('received_at', { ascending: false }),
      untypedFrom<ReceiptItemRow>('sicoob_order_receipt_items')
        .select(
          'receipt_id, order_id, order_item_id, received_quantity, damaged_quantity, missing_quantity',
        )
        .eq('order_id', orderId),
    ]);
    if (isMissingTable(receipts.error)) return null;
    const failure = order.error ?? items.error ?? receipts.error ?? lines.error;
    if (failure) throw new Error(failure.message);

    const rows = receipts.data ?? [];
    const [names, urls] = await Promise.all([
      loadNames([...new Set(rows.map((row) => row.received_by))]),
      loadProofUrls(rows.map((row) => row.proof_path)),
    ]);

    return {
      consolidated: Boolean(order.data?.consolidation_id),
      items: (items.data ?? []) as ReceiptOrderItem[],
      receipts: rows.map((row) => ({
        id: row.id,
        idempotency_key: row.idempotency_key,
        notes: row.notes,
        received_at: row.received_at,
        received_by_name: names.get(row.received_by) ?? 'Usuário',
        proof_url: urls.get(row.proof_path) ?? null,
        lines: (lines.data ?? []).filter((line) => line.receipt_id === row.id),
      })),
    };
  },

  async record(input: {
    orderId: string;
    idempotencyKey: string;
    documentId: string;
    lines: ReceiptPayloadLine[];
    notes: string;
  }): Promise<string> {
    const { data, error } = await supabase.rpc(
      'sicoob_record_order_receipt' as never,
      {
        p_order_id: input.orderId,
        p_idempotency_key: input.idempotencyKey,
        p_document_id: input.documentId,
        p_items: input.lines,
        p_notes: input.notes.trim() || null,
      } as never,
    );
    if (error) throw new Error(error.message);
    return data as unknown as string;
  },
};
