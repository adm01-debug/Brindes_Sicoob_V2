import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import type { LoteProducao } from "@/lib/sicoob/productionBatch";

const KEY = "plb42-lotes-producao";

type Resultado = { error: { message: string } | null };

async function erroDe(promise: PromiseLike<Resultado> | Resultado): Promise<void> {
  const { error } = await promise;
  if (error) throw new Error(error.message);
}

export function useProductionBatches(orderId: string | undefined) {
  return useQuery({
    queryKey: [KEY, orderId],
    enabled: Boolean(orderId),
    queryFn: async (): Promise<LoteProducao[]> => {
      const { data, error } = await supabase.rpc("list_sicoob_production_batches" as never, {
        p_order_id: orderId,
      } as never);
      if (error) throw error;
      return (data ?? []) as unknown as LoteProducao[];
    },
  });
}

function invalidar(qc: ReturnType<typeof useQueryClient>, orderId?: string) {
  void qc.invalidateQueries({ queryKey: [KEY] });
  if (orderId) void qc.invalidateQueries({ queryKey: [KEY, orderId] });
  void qc.invalidateQueries({ queryKey: ["sicoob-order-incidents"] });
}

function useMutacao<TVars>(
  chamada: (vars: TVars) => PromiseLike<Resultado>,
  mensagem: string,
  orderId?: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: TVars) => {
      await erroDe(await chamada(vars));
      return vars;
    },
    onSuccess: () => {
      toast({ title: mensagem });
      invalidar(qc, orderId);
    },
    onError: (e: Error) => toast({ title: "Não foi possível concluir", description: e.message, variant: "destructive" }),
  });
}

export interface AbrirLoteVars {
  orderId: string;
  itemId: string;
  fornecedor: string;
  material: string;
  tecnica: string;
  quantidadePlanejada?: number;
}

export function useAbrirLote(orderId?: string) {
  return useMutacao<AbrirLoteVars>(
    (v) =>
      supabase.rpc("open_sicoob_production_batch" as never, {
        p_order_id: v.orderId,
        p_item_id: v.itemId,
        p_supplier_name: v.fornecedor,
        p_material: v.material,
        p_tecnica: v.tecnica,
        p_quantidade_planejada: v.quantidadePlanejada ?? null,
      } as never),
    "Lote aberto",
    orderId,
  );
}

export function useConfirmarMaterial(orderId?: string) {
  return useMutacao<{ batchId: string; material: string; tecnica: string }>(
    (v) =>
      supabase.rpc("confirm_sicoob_production_batch_material" as never, {
        p_batch_id: v.batchId,
        p_material: v.material,
        p_tecnica: v.tecnica,
      } as never),
    "Material e técnica confirmados",
    orderId,
  );
}

export function useApontarProducao(orderId?: string) {
  return useMutacao<{ batchId: string; produzida: number; rejeitada: number }>(
    (v) =>
      supabase.rpc("record_sicoob_production_batch" as never, {
        p_batch_id: v.batchId,
        p_produzida: v.produzida,
        p_rejeitada: v.rejeitada,
      } as never),
    "Produção apontada",
    orderId,
  );
}

export function useInspecionarLote(orderId?: string) {
  return useMutacao<{ batchId: string; aprovado: boolean; nota: string }>(
    (v) =>
      supabase.rpc("inspect_sicoob_production_batch" as never, {
        p_batch_id: v.batchId,
        p_aprovado: v.aprovado,
        p_nota: v.nota,
      } as never),
    "Inspeção registrada",
    orderId,
  );
}

export function useCancelarLote(orderId?: string) {
  return useMutacao<{ batchId: string; motivo: string }>(
    (v) =>
      supabase.rpc("cancel_sicoob_production_batch" as never, {
        p_batch_id: v.batchId,
        p_motivo: v.motivo,
      } as never),
    "Lote cancelado",
    orderId,
  );
}