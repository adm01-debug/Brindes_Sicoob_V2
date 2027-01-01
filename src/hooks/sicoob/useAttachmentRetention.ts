import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { validarRevogacao } from "@/lib/sicoob/storage-retention";

const KEY = "pla-t076-retencao-anexos";

type Resultado = { error: { message: string } | null };

async function erroDe(promise: PromiseLike<Resultado> | Resultado): Promise<void> {
  const { error } = await promise;
  if (error) throw new Error(error.message);
}

export interface RetencaoAnexo {
  retention_days: number | null;
  guarda_legal: boolean;
  revoked_at: string | null;
  motivo: string | null;
  expurgo_em: string | null;
  dias_restantes: number | null;
}

export function useAttachmentRetention(bucket: string, path: string | null | undefined) {
  return useQuery({
    queryKey: [KEY, bucket, path],
    enabled: Boolean(path),
    queryFn: async (): Promise<RetencaoAnexo | null> => {
      const { data, error } = await supabase.rpc("get_sicoob_attachment_retention" as never, {
        p_bucket: bucket,
        p_object_path: path,
      } as never);
      if (error) throw error;
      const linhas = (data ?? []) as unknown as RetencaoAnexo[];
      return linhas[0] ?? null;
    },
  });
}

export interface AmostraRecuperacao {
  bucket: string;
  object_path: string;
  order_id: string | null;
  created_at: string;
  revoked_at: string | null;
}

export function useAmostraRecuperacao(habilitado: boolean) {
  return useQuery({
    queryKey: [KEY, "amostra"],
    enabled: habilitado,
    queryFn: async (): Promise<AmostraRecuperacao[]> => {
      const { data, error } = await supabase.rpc("list_sicoob_attachment_retention_sample" as never, {
        p_limit: 25,
      } as never);
      if (error) throw error;
      return (data ?? []) as unknown as AmostraRecuperacao[];
    },
  });
}

function useInvalidacao() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: [KEY] });
    void qc.invalidateQueries({ queryKey: [KEY, "amostra"] });
  };
}

export function useRevogarAnexo() {
  const invalidar = useInvalidacao();
  return useMutation({
    mutationFn: async (v: { bucket: string; path: string; motivo: string; detalhe?: string | null }) => {
      const valido = validarRevogacao({ motivo: v.motivo, detalhe: v.detalhe, registrosAfetados: 1 });
      if (!valido.ok) throw new Error(valido.erro);
      await erroDe(
        await supabase.rpc("revoke_sicoob_attachment" as never, {
          p_bucket: v.bucket,
          p_object_path: v.path,
          p_motivo: v.motivo,
          p_detalhe: v.detalhe ?? null,
        } as never),
      );
    },
    onSuccess: () => {
      toast({ title: "Arquivo revogado", description: "Continua recuperável por 30 dias." });
      invalidar();
    },
    onError: (e: Error) =>
      toast({ title: "Não foi possível revogar", description: e.message, variant: "destructive" }),
  });
}

export function useRestaurarAnexo() {
  const invalidar = useInvalidacao();
  return useMutation({
    mutationFn: async (v: { bucket: string; path: string }) => {
      await erroDe(
        await supabase.rpc("restore_sicoob_attachment" as never, {
          p_bucket: v.bucket,
          p_object_path: v.path,
        } as never),
      );
    },
    onSuccess: () => {
      toast({ title: "Arquivo restaurado" });
      invalidar();
    },
    onError: (e: Error) =>
      toast({ title: "Não foi possível restaurar", description: e.message, variant: "destructive" }),
  });
}