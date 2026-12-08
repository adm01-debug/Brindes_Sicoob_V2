import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

export function useNotificationOmnichannel() {
  const queryClient = useQueryClient();
  // ADM-28: sem o filtro de usuario o painel dependia exclusivamente do RLS.
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const { data: digests, isLoading: isLoadingDigests } = useQuery({
    queryKey: ["notification_digests", userId],
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("notification_digests")
        .select("*")
        .eq("user_id", userId)
        .order("scheduled_for", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: scheduled, isLoading: isLoadingScheduled } = useQuery({
    queryKey: ["scheduled_notifications", userId],
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("scheduled_notifications")
        .select("*")
        .eq("user_id", userId)
        .order("scheduled_for", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: logs, isLoading: isLoadingLogs } = useQuery({
    queryKey: ["notification_logs", userId],
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("notification_logs")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const cancelScheduled = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("scheduled_notifications")
        .update({ status: "cancelled" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scheduled_notifications", userId] });
      toast.success("Notificação cancelada");
    },
  });

  return {
    digests,
    scheduled,
    logs,
    isLoading: isLoadingDigests || isLoadingScheduled || isLoadingLogs,
    cancelScheduled: cancelScheduled.mutate,
  };
}
