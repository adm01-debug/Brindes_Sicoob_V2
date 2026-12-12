import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { sicoobOrderService } from "@/services/sicoob/orderService";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";

/**
 * Comentários do pedido Sicoob (PLB-40). Não reaproveita `useOrderComments`
 * (hooks/orders/extensions): aquele hook grava em `order_comments`, cuja FK
 * aponta para `orders(id)` e nunca para `sicoob_orders(id)` — o INSERT
 * falharia por violação de chave estrangeira para qualquer pedido Sicoob.
 */
export const useSicoobOrderComments = (orderId?: string, filters?: { search?: string }) => {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const { data, isLoading } = useQuery({
    queryKey: ["sicoob-order-comments", orderId, filters, page],
    queryFn: () => {
      if (!orderId) throw new Error("Pedido não informado");
      return sicoobOrderService.listOrderComments(orderId, { ...filters, page, pageSize });
    },
    enabled: !!orderId,
  });

  const addComment = useMutation({
    mutationFn: async ({
      content,
      isInternal = false,
      attachments = null,
    }: {
      content: string;
      isInternal?: boolean;
      attachments?: Json | null;
    }) => {
      if (!orderId) throw new Error("Pedido não informado");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      return sicoobOrderService.addOrderComment(orderId, user.id, content, { isInternal, attachments });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sicoob-order-comments", orderId] });
      toast.success("Comentário enviado");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Erro ao enviar comentário");
    },
  });

  return {
    comments: data?.comments,
    totalCount: data?.count,
    isLoading,
    addComment,
    page,
    setPage,
    pageSize,
  };
};