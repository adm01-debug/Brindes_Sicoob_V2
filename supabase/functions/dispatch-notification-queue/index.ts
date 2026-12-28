/**
 * ADM-27: despachante das notificações adiadas.
 *
 * Chamado pelo pg_cron (`notification-queue-dispatch`). Antes, o Não Perturbe
 * gravava em `scheduled_notifications` e o resumo em `notification_digests`,
 * e nada nunca lia essas tabelas — a notificação se perdia.
 */
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { processarFila, type Agendada, type Digest, type RunnerDeps } from "./queue-runner.ts";
import type { NotificationPreferences } from "./notification-channels.ts";
import { canalAtivo, type ClienteCanais } from "../_shared/notification-channel-catalog.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-request-id, traceparent",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "dispatch-notification-queue", requestId, req });
  log.info("request_start");

  if (req.method !== "POST") {
    log.warn("metodo_nao_permitido", { method: req.method });
    return log.respond(json({ error: "metodo_nao_permitido" }, 405));
  }

  // PLC-38: endpoint publico (verify_jwt=false) com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "dispatch-notification-queue", publicEndpointBudgets.generic);
  if (limitado) {
    log.warn("rate_limit_excedido", { status: limitado.status });
    return log.respond(limitado);
  }

  const denied = await requireInternalService(req);
  if (denied) {
    log.warn("chamador_nao_autorizado", { status: denied.status });
    return log.respond(denied);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const agora = new Date().toISOString();

  const deps: RunnerDeps = {
    resendKey: Deno.env.get("RESEND_API_KEY"),
    zappUrl: Deno.env.get("ZAPP_MENSAGENS_URL"),
    zappSecret: Deno.env.get("ZAPP_MENSAGENS_SECRET"),
    // EDG-23: SMS pela Twilio; sem as tres variaveis o canal fica desligado.
    twilioAccountSid: Deno.env.get("TWILIO_ACCOUNT_SID"),
    twilioAuthToken: Deno.env.get("TWILIO_AUTH_TOKEN"),
    twilioFrom: Deno.env.get("TWILIO_SMS_FROM"),
    canalAtivo: (canal) => canalAtivo(supabase as unknown as ClienteCanais, canal),
    buscarVencidas: async (limite) => {
      const { data, error } = await supabase
        .from("scheduled_notifications")
        .select("id, user_id, payload")
        .eq("status", "scheduled")
        .lte("scheduled_for", agora)
        .order("scheduled_for", { ascending: true })
        .limit(limite);
      if (error) throw error;
      return (data ?? []) as Agendada[];
    },
    buscarDigests: async (limite) => {
      const { data, error } = await supabase
        .from("notification_digests")
        .select("id, user_id, subject, content_data")
        .eq("status", "pending")
        .lte("scheduled_for", agora)
        .order("scheduled_for", { ascending: true })
        .limit(limite);
      if (error) throw error;
      return (data ?? []) as Digest[];
    },
    buscarPreferencias: async (userId) => {
      const { data } = await supabase
        .from("notification_preferences")
        .select("email_enabled, push_enabled, whatsapp_enabled, sms_enabled, phone_number, dnd_enabled, dnd_start, dnd_end, digest_enabled, digest_frequency")
        .eq("user_id", userId)
        .maybeSingle();
      return (data ?? null) as NotificationPreferences | null;
    },
    buscarEmail: async (userId) => {
      const { data } = await supabase.auth.admin.getUserById(userId);
      return data?.user?.email ?? undefined;
    },
    // PLA-T047: mesma regra do helper `sicoob_actor_is_active` (profiles
    // is_active + sem deleted_at), mas aplicada aqui porque aquela função SQL
    // libera `service_role` — e esta edge roda como service_role, então ela
    // diria "ativo" para todo mundo.
    destinatarioAtivo: async (userId) => {
      const { data } = await supabase
        .from("profiles")
        .select("is_active, deleted_at")
        .or(`user_id.eq.${userId},id.eq.${userId}`)
        .maybeSingle();
      const perfil = data as { is_active?: boolean | null; deleted_at?: string | null } | null;
      // Sem perfil = usuário de auth sem cadastro no portal; não é desligado.
      if (!perfil) return true;
      return perfil.is_active === true && !perfil.deleted_at;
    },
    buscarWhatsapp: async (userId) => {
      const { data } = await supabase
        .from("profiles")
        .select("phone")
        .eq("user_id", userId)
        .maybeSingle();
      const telefone = (data as { phone?: string | null } | null)?.phone ?? undefined;
      return telefone?.trim() || undefined;
    },
    buscarTelefoneSms: async (userId) => {
      // O numero escolhido pelo proprio colaborador vence o telefone do perfil.
      const { data: prefs } = await supabase
        .from("notification_preferences")
        .select("phone_number")
        .eq("user_id", userId)
        .maybeSingle();
      const escolhido = (prefs as { phone_number?: string | null } | null)?.phone_number;
      if (escolhido?.trim()) return escolhido.trim();
      const { data: perfil } = await supabase
        .from("profiles")
        .select("phone")
        .eq("user_id", userId)
        .maybeSingle();
      return (perfil as { phone?: string | null } | null)?.phone?.trim() || undefined;
    },
    inserirNoApp: async (userId, notificacao) => {
      await supabase.from("workspace_notifications").insert({
        user_id: userId,
        title: notificacao.title,
        message: notificacao.message,
        type: "info",
        category: "system",
        action_url: notificacao.action_url ?? null,
        is_read: false,
      });
    },
    marcarAgendada: async (id, status, erro) => {
      await supabase
        .from("scheduled_notifications")
        .update({ status, last_attempt: new Date().toISOString(), error_message: erro ?? null })
        .eq("id", id);
    },
    marcarDigest: async (id, status, erro) => {
      await supabase
        .from("notification_digests")
        .update({ status, sent_at: status === "sent" ? new Date().toISOString() : null, error_log: erro ?? null })
        .eq("id", id);
    },
    logar: async (entrada) => {
      await supabase.from("notification_logs").insert({
        user_id: entrada.user_id,
        channel: entrada.channel,
        status: entrada.status,
        error_code: entrada.motivo ?? null,
        provider_response: { contexto: entrada.contexto },
      });
    },
  };

  try {
    const resultado = await processarFila(deps);
    log.info("fila_processada", { ...resultado });
    return log.respond(json({ success: true, ...resultado }));
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : "erro desconhecido";
    log.error("fila_falhou", { err: erro });
    return log.respond(json({ error: mensagem }, 500));
  }
});
