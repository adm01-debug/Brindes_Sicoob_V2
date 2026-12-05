import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Linha da tabela `coupon_redemptions` (ADM-18).
 *
 * O tipo e declarado aqui, e nao lido de `Database`, porque os tipos gerados do
 * Supabase sao regenerados a partir do banco publicado: enquanto a migration
 * 20261205140000 nao estiver aplicada, `Database` ainda nao conhece a tabela.
 */
export interface CouponRedemption {
  id: string;
  coupon_id: string;
  user_id: string | null;
  order_id: string | null;
  code: string;
  discount_amount: number;
  reference: string | null;
  created_at: string;
}

interface UseCouponRedemptionsParams {
  couponId?: string;
  limit?: number;
}

/**
 * Historico de uso dos cupons. Com `couponId`, filtra um cupom; sem ele, lista os
 * usos mais recentes de todos. A RLS de `coupon_redemptions` ja restringe a
 * leitura ao administrador, entao nao ha filtro de perfil no cliente.
 */
export function useCouponRedemptions({ couponId, limit = 200 }: UseCouponRedemptionsParams = {}) {
  return useQuery({
    queryKey: ["coupon-redemptions", couponId ?? "all", limit],
    queryFn: async (): Promise<CouponRedemption[]> => {
      let query = supabase
        .from("coupon_redemptions" as never)
        .select("id, coupon_id, user_id, order_id, code, discount_amount, reference, created_at")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (couponId) query = query.eq("coupon_id", couponId);

      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as unknown as CouponRedemption[];
    },
    staleTime: 30_000,
  });
}
