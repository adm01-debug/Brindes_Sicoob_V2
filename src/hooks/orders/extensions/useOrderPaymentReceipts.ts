import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { requireOrderId } from '@/hooks/orders/require-order-id';

export const ORDER_PAYMENT_RECEIPTS_KEY = 'order-payment-receipts';

const COLUNAS =
  'id, invoice_id, amount, payment_method, payment_date, receipt_url, reference, notes, created_at';

export interface OrderPaymentReceipt {
  id: string;
  invoice_id: string | null;
  amount: number;
  payment_method: string;
  payment_date: string;
  receipt_url: string | null;
  reference: string | null;
  notes: string | null;
  created_at: string;
}

export interface RegisterOrderPaymentReceiptInput {
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  reference?: string | null;
  receiptUrl?: string | null;
  notes?: string | null;
}

/**
 * A RLS de order_payments só aceita a baixa de quem é dono do pedido, admin, manager,
 * dev, gerente do PA ou gestor da cooperativa. A aba "Pagamento" aparece para um
 * conjunto maior de perfis, então a negação precisa virar frase e não código cru.
 */
export function mensagemDeFalhaNaBaixa(error: unknown): string {
  const codigo = (error as { code?: string } | null)?.code;
  if (codigo === '42501') {
    return 'Seu perfil não tem permissão para registrar baixa neste pedido.';
  }
  return error instanceof Error ? error.message : 'Não foi possível registrar a baixa.';
}

async function inserirBaixa(
  orderId: string,
  input: RegisterOrderPaymentReceiptInput,
): Promise<OrderPaymentReceipt> {
  const { data: sessao } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('order_payments')
    .insert({
      order_id: orderId,
      amount: input.amount,
      payment_date: input.paymentDate,
      payment_method: input.paymentMethod,
      reference: input.reference ?? null,
      receipt_url: input.receiptUrl ?? null,
      notes: input.notes ?? null,
      created_by: sessao?.user?.id ?? null,
    })
    .select(COLUNAS)
    .single();
  if (error) throw error;
  return data as OrderPaymentReceipt;
}

export function useOrderPaymentReceipts(orderId?: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [ORDER_PAYMENT_RECEIPTS_KEY, orderId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('order_payments')
        .select(COLUNAS)
        .eq('order_id', requireOrderId(orderId))
        .order('payment_date', { ascending: false });
      if (error) throw error;
      return (data ?? []) as OrderPaymentReceipt[];
    },
    enabled: Boolean(orderId),
  });

  const registerReceipt = useMutation({
    mutationFn: (input: RegisterOrderPaymentReceiptInput) =>
      inserirBaixa(requireOrderId(orderId), input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ORDER_PAYMENT_RECEIPTS_KEY, orderId] });
      queryClient.invalidateQueries({ queryKey: ['sicoob-order-payments', orderId] });
      toast.success('Baixa registrada');
    },
    onError: (error) => {
      toast.error(mensagemDeFalhaNaBaixa(error));
    },
  });

  return {
    receipts: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    registerReceipt,
  };
}
