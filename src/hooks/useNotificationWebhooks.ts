/**
 * Destinos de webhook de notificação (`webhook_configs`) e o histórico de
 * entregas (`webhook_logs`), para /admin/conexoes > Webhooks > Notificações.
 *
 * Segredo: a coluna legada `secret` nunca é lida nem escrita (o banco nem
 * concede o privilégio); o destino guarda só `secret_ref`, o nome da credencial
 * usada na assinatura. Quem grava `webhook_logs` e os contadores é a edge
 * `webhook-dispatcher` (service_role); daqui só há leitura dos logs.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getEventSamplePayload } from "@/lib/webhook-events-payload-samples";
import { gerarSecretRef, type DestinoFormValues } from "@/lib/notification-webhooks";

export const COLUNAS_DESTINO =
  "id, user_id, system, name, url, events, is_active, max_retries, retry_delay_seconds, last_triggered_at, total_calls, failed_calls, created_at, secret_ref, consecutive_failures, auto_disabled_at, auto_disabled_reason, updated_at";

export interface NotificationWebhook {
  id: string;
  user_id: string | null;
  system: string;
  name: string;
  url: string;
  events: string[];
  is_active: boolean | null;
  max_retries: number | null;
  retry_delay_seconds: number | null;
  last_triggered_at: string | null;
  total_calls: number | null;
  failed_calls: number | null;
  created_at: string | null;
  secret_ref: string | null;
  consecutive_failures: number;
  auto_disabled_at: string | null;
  auto_disabled_reason: string | null;
  updated_at: string;
}

export interface NotificationWebhookLog {
  id: string;
  webhook_id: string | null;
  event_type: string;
  payload: unknown;
  status_code: number | null;
  response_body: string | null;
  success: boolean | null;
  attempt_number: number | null;
  duration_ms: number | null;
  created_at: string | null;
}

export const NOTIFICATION_WEBHOOKS_KEY = ["notification-webhooks"] as const;
export const NOTIFICATION_WEBHOOK_LOGS_KEY = ["notification-webhook-logs"] as const;

export function useNotificationWebhooks() {
  return useQuery({
    queryKey: NOTIFICATION_WEBHOOKS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("webhook_configs")
        .select(COLUNAS_DESTINO)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as NotificationWebhook[];
    },
  });
}

export function useCreateNotificationWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: DestinoFormValues) => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sessão expirada. Entre novamente.");
      const secretRef = values.assinar ? gerarSecretRef() : null;
      const { data, error } = await supabase
        .from("webhook_configs")
        .insert({
          user_id: auth.user.id,
          name: values.name,
          system: values.system,
          url: values.url,
          events: values.events,
          max_retries: values.max_retries,
          retry_delay_seconds: values.retry_delay_seconds,
          secret_ref: secretRef,
        })
        .select(COLUNAS_DESTINO)
        .single();
      if (error) throw error;
      return data as NotificationWebhook;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATION_WEBHOOKS_KEY }),
  });
}

/** Ativar de novo também zera a falha seguida e o motivo da auto-desativação. */
export function useToggleNotificationWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const campos = ativo
        ? { is_active: true, consecutive_failures: 0, auto_disabled_at: null, auto_disabled_reason: null }
        : { is_active: false };
      const { error } = await supabase.from("webhook_configs").update(campos).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATION_WEBHOOKS_KEY }),
  });
}

export function useDeleteNotificationWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("webhook_configs").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATION_WEBHOOKS_KEY });
      void queryClient.invalidateQueries({ queryKey: NOTIFICATION_WEBHOOK_LOGS_KEY });
    },
  });
}

export interface ResultadoDoTeste {
  ok: boolean;
  success: boolean;
  status_code: number | null;
  latency_ms: number | null;
  error?: string;
}

/** Entrega única de teste pelo `webhook-dispatcher`: assina, grava em webhook_logs e não mexe em contador. */
export function useTestNotificationWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, evento }: { id: string; evento: string }) => {
      const { data, error } = await supabase.functions.invoke("webhook-dispatcher", {
        body: { event: evento, payload: getEventSamplePayload(evento), test_mode: true, test_config_id: id },
      });
      if (error) throw error;
      return data as ResultadoDoTeste;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATION_WEBHOOK_LOGS_KEY }),
  });
}

interface UseNotificationWebhookLogsOptions {
  webhookId: string | null;
  somenteFalhas?: boolean;
  page?: number;
  pageSize?: number;
}

export function useNotificationWebhookLogs(options: UseNotificationWebhookLogsOptions) {
  const { webhookId, somenteFalhas = false, page = 1, pageSize = 20 } = options;
  return useQuery({
    queryKey: [...NOTIFICATION_WEBHOOK_LOGS_KEY, webhookId, somenteFalhas, page, pageSize],
    enabled: Boolean(webhookId),
    queryFn: async () => {
      let query = supabase
        .from("webhook_logs")
        .select(
          "id, webhook_id, event_type, payload, status_code, response_body, success, attempt_number, duration_ms, created_at",
          { count: "exact" },
        )
        .eq("webhook_id", webhookId as string)
        .order("created_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);
      if (somenteFalhas) query = query.eq("success", false);

      const { data, error, count } = await query;
      if (error) throw error;
      const totalCount = count ?? 0;
      return {
        logs: (data ?? []) as NotificationWebhookLog[],
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      };
    },
  });
}
