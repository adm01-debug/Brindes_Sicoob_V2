// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
/**
 * quote-followup-reminders
 * Cria notificações para vendedores cujos orçamentos enviados há ≥2 dias
 * ainda não foram visualizados pelo cliente. Idempotente por dia (não duplica).
 *
 * EDG-25: a versão anterior gravava `is_sent: true` em `follow_up_reminders` e
 * não avisava ninguém - o vendedor ficava sem lembrete nenhum. Agora cada
 * lembrete vira linha em `workspace_notifications` (o mesmo sino que o app lê)
 * e só é marcado como enviado o que realmente foi gravado.
 */
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { resolverTextoNotificacao, type ClienteModelos } from "../_shared/notification-template.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-request-id, traceparent",
};

Deno.serve(withStructuredLogging("quote-followup-reminders", async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // PLC-38: endpoint publico com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "quote-followup-reminders", publicEndpointBudgets.generic);
  if (limitado) return limitado;
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "metodo_nao_permitido" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const denied = await requireInternalService(req);
  if (denied) return denied;

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

    // 1) Orçamentos enviados há ≥2d
    const { data: quotes, error: qErr } = await supabase
      .from("quotes")
      .select("id, quote_number, client_name, seller_id, updated_at")
      .in("status", ["sent", "pending"])
      .lte("updated_at", twoDaysAgo)
      .limit(500);

    if (qErr) throw qErr;
    if (!quotes || quotes.length === 0) {
      return new Response(JSON.stringify({ ok: true, processed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const quoteIds = quotes.map((q) => q.id);

    // 2) Filtra os que JÁ foram visualizados via tokens
    const { data: viewed } = await supabase
      .from("quote_approval_tokens")
      .select("quote_id")
      .in("quote_id", quoteIds)
      .not("viewed_at", "is", null);

    const viewedSet = new Set((viewed || []).map((v) => v.quote_id));
    const candidates = quotes.filter((q) => !viewedSet.has(q.id));

    // 3) Idempotência: ignora os que já têm reminder hoje
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const { data: existing } = await supabase
      .from("follow_up_reminders")
      .select("quote_id")
      .in("quote_id", candidates.map((c) => c.id))
      .gte("created_at", todayStart.toISOString());
    const existingSet = new Set((existing || []).map((e) => e.quote_id));

    const pendentes = candidates.filter((c) => !existingSet.has(c.id) && c.seller_id);

    let inserted = 0;
    for (const c of pendentes) {
      // Texto do modelo editado em /admin/notificacoes; sem modelo (ou modelo
      // inválido) sai o padrão do código, idêntico ao texto anterior.
      const { title: titulo, message: mensagem } = await resolverTextoNotificacao(
        supabase as unknown as ClienteModelos,
        { system: "orcamentos", event_type: "followup_sem_visualizacao", channel: "app" },
        { numero_orcamento: c.quote_number, cliente: c.client_name || "?" },
      );
      const agora = new Date().toISOString();

      // 4a) o lembrete precisa existir onde o vendedor enxerga (o sino do app).
      const { error: notifErr } = await supabase.from("workspace_notifications").insert({
        user_id: c.seller_id!,
        title: titulo,
        message: mensagem,
        type: "warning",
        category: "follow_up",
        action_url: `/orcamentos/${c.id}`,
        metadata: { quote_id: c.id, reminder_type: "no_view", source: "quote-followup-reminders" },
        is_read: false,
      });
      if (notifErr) {
        // Sem o aviso gravado não marcamos como enviado: a próxima execução tenta de novo.
        console.error("quote-followup-reminders: falha ao notificar", c.id, notifErr.message);
        continue;
      }

      // 4b) push para quem estiver com o app fechado. Best-effort: a linha
      // in-app acima já garante que o vendedor vê o lembrete no sino.
      const { error: pushErr } = await supabase.rpc("enqueue_notification_push", {
        _user_id: c.seller_id!,
        _title: titulo,
        _message: mensagem,
        _type: "warning",
        _category: "follow_up",
        _action_url: `/orcamentos/${c.id}`,
        _metadata: { quote_id: c.id, reminder_type: "no_view" },
      });
      if (pushErr) console.error("quote-followup-reminders: push nao enfileirado", c.id, pushErr.message);

      const { error: remErr } = await supabase.from("follow_up_reminders").insert({
        quote_id: c.id,
        seller_id: c.seller_id!,
        reminder_type: "no_view",
        scheduled_for: agora,
        title: titulo,
        notes: mensagem,
        is_sent: true,
        sent_at: agora,
      });
      if (remErr) {
        console.error("quote-followup-reminders: lembrete nao registrado", c.id, remErr.message);
        continue;
      }
      inserted += 1;
    }

    return new Response(
      JSON.stringify({ ok: true, scanned: quotes.length, candidates: candidates.length, inserted }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("quote-followup-reminders error:", err);
    return new Response(JSON.stringify({ ok: false, error: "erro_interno" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
