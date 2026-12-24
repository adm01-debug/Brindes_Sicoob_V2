import { createClient } from "npm:@supabase/supabase-js@2.42.7"
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { sendScheduledReportEmail } from "../_shared/scheduled-report-email.ts";
import {
  buildMonthlyHealthReport,
  cycleReferenceDate,
  markMonthlyReportSent,
  monthlyReportIdempotencyKey,
  persistMonthlyHealthReport,
  renderMonthlyHealthHtml,
} from "./report-data.ts";

const errorMessage = (error: unknown) => error instanceof Error ? error.message : "erro_desconhecido";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-request-id, traceparent',
}

/**
 * DOC-34: a gestao recebe o relatorio mensal.
 *
 * O envio acontece aqui, nao no cron: `net.http_post` do despachante descarta
 * o corpo da resposta, entao a edge precisa ter o efeito (gravar o ciclo e
 * mandar o e-mail). O caminho manual (admin pedindo o relatorio) nao envia,
 * so devolve — quem pediu esta vendo a tela.
 *
 * Destinatarios: `SICOOB_MONTHLY_REPORT_RECIPIENTS` (lista separada por virgula)
 * e, na falta dela, todos os usuarios com papel `admin`. Sem destinatario
 * valido a chamada de cron nao envia e registra o motivo: e configuracao, nao
 * falha de codigo.
 */
// Tipo do cliente real: `ReturnType<typeof createClient>` puro escolheria a
// sobrecarga sem argumentos e devolveria schema `never`, reprovando todo
// `.from(...)` no `deno check`.
type SupabaseClient = ReturnType<typeof createClient<any, 'public', any>>;

async function resolveRecipients(
  supabaseClient: SupabaseClient,
): Promise<string[]> {
  const configured = (Deno.env.get("SICOOB_MONTHLY_REPORT_RECIPIENTS") ?? "")
    .split(",")
    .map((email) => email.trim())
    .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
  if (configured.length > 0) return [...new Set(configured)];

  const { data: admins, error } = await supabaseClient
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin");
  if (error) throw error;
  const ids = (admins ?? []).map((row: { user_id: string }) => row.user_id).filter(Boolean);
  if (ids.length === 0) return [];

  const { data: profiles, error: profilesError } = await supabaseClient
    .from("profiles")
    .select("email")
    // `user_roles.user_id` e o id do auth.users; em `profiles` isso e `user_id`
    // (`id` e a chave propria do perfil: em 12 de 14 perfis os dois diferem).
    .in("user_id", ids);
  if (profilesError) throw profilesError;

  return [...new Set(
    (profiles ?? [])
      .map((row: { email?: string | null }) => (row.email ?? "").trim())
      .filter((email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)),
  )] as string[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'metodo_nao_permitido' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // PLC-38: endpoint publico com teto por IP (check_rate_limit). Ficava dentro do
  // ramo OPTIONS, entao nunca valia para o POST que faz o trabalho.
  const limitado = await guardPublicEndpoint(req, "monthly-health-report", publicEndpointBudgets.generic);
  if (limitado) return limitado;

  const denied = await requireInternalService(req)
  if (denied) return denied

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "monthly-health-report", requestId, req });
  const isCron = await req.clone().json().then(
    (body: { trigger?: string }) => body?.trigger === 'cron',
    () => false,
  );
  log.info("report_generation_start", { trigger: isCron ? "cron" : "manual" });

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Cron do dia 1o fecha o mes que terminou; consulta manual mostra o mes corrente.
    const report = await buildMonthlyHealthReport({
      supabase: supabaseClient,
      reference: isCron ? cycleReferenceDate(new Date()) : undefined,
      generatedAt: new Date(),
    });
    log.info("report_generated", { period: report.period, status: report.status });

    // Consulta manual: devolve sem gravar e sem enviar.
    if (!isCron) {
      return log.respond(new Response(JSON.stringify(report), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }));
    }

    const recipients = await resolveRecipients(supabaseClient);
    if (recipients.length === 0) {
      log.warn("report_no_recipients", { period: report.period });
      return log.respond(new Response(JSON.stringify({
        ...report,
        delivered: false,
        reason: "sem_destinatario_configurado",
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }));
    }

    const { created } = await persistMonthlyHealthReport({
      supabase: supabaseClient,
      report,
      recipients,
    });
    if (!created) {
      log.info("report_already_delivered", { period: report.period });
      return log.respond(new Response(JSON.stringify({
        ...report,
        delivered: false,
        reason: "ciclo_ja_registrado",
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }));
    }

    const emailSent = await sendScheduledReportEmail(
      {
        apiKey: Deno.env.get("RESEND_API_KEY"),
        to: recipients.join(","),
        subject: `Relatorio mensal de saude - ${report.period} (${report.status})`,
        html: renderMonthlyHealthHtml(report),
        idempotencyKey: monthlyReportIdempotencyKey(report.period),
      },
      async (providerId) => {
        await markMonthlyReportSent(supabaseClient, report.period, providerId);
      },
    );

    log.info("report_delivered", { period: report.period, recipients: recipients.length, emailSent });

    return log.respond(new Response(JSON.stringify({
      ...report,
      delivered: true,
      recipients: recipients.length,
      provider_message_id: emailSent,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    }));

  } catch (error) {
    const message = errorMessage(error);
    log.error("report_generation_failed", { err: message });
    return log.respond(new Response(JSON.stringify({ error: message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500
    }));
  }
})