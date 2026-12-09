/**
 * useNotificationChannels — liga/desliga canais de entrega (`notification_channels`).
 *
 * Só `name`, `provider_name` e `is_active` trafegam: a coluna `config` nunca é
 * lida pelo navegador (o banco também a proíbe de guardar segredo). Linha ausente
 * = canal ativo (as edges tratam assim), então desligar cria a linha.
 * Leitura e escrita só passam para `is_admin()` (RLS).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { encontrarCanal, validarCanal } from "@/lib/notification-channel-catalog";

export interface CanalSalvo {
  id: string;
  name: string;
  provider_name: string;
  is_active: boolean | null;
}

const CHAVE = ["notification-channels"] as const;

export function useNotificationChannels() {
  return useQuery({
    queryKey: CHAVE,
    queryFn: async (): Promise<CanalSalvo[]> => {
      const { data, error } = await supabase
        .from("notification_channels")
        .select("id, name, provider_name, is_active")
        .order("name");
      if (error) throw error;
      return (data ?? []) as CanalSalvo[];
    },
  });
}

export function useSalvarCanal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, ativo }: { name: string; ativo: boolean }) => {
      const erro = validarCanal(name, ativo);
      const canal = encontrarCanal(name);
      if (erro || !canal) throw new Error(erro ?? `Canal desconhecido: ${name}`);
      const { error } = await supabase
        .from("notification_channels")
        .upsert({ name, provider_name: canal.provedor, is_active: ativo }, { onConflict: "name" });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
