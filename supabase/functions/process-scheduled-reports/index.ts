// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";
import { authorize } from "../_shared/authorize.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import {
  buildScheduledReportIdempotencyKey,
  sendScheduledReportEmail,
} from "../_shared/scheduled-report-email.ts";
import {
  generateScheduledReportHtml,
  type ScheduledReportRow,
} from "../_shared/scheduled-report-data.ts";
import { calculateNextRun, getAnchorDay } from "../send-scheduled-reports/report-types.ts";
import { deliverScheduledReport } from "../send-scheduled-reports/report-delivery.ts";
import {
  decideScheduledReportEligibility,
  runScheduledReportBatch,
} from "../send-scheduled-reports/report-eligibility.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { decodeLimitedBody, readLimitedBody } from "../_shared/read-limited-body.ts";
import { contractResponseHeaders, parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";
import {
  MANUAL_SEND_BUDGET,
  buildManualIdempotencyScope,
  buildManualSentPatch,
  executeManualSend,
} from "./manual-send.ts";

/**
 * Executor "por id" dos relatorios agendados.
 *
 * - Usuario logado (JWT) + `{ report_id }`: "Enviar agora" do proprio
 *   agendamento. A posse e provada com o cliente do usuario (RLS) antes de
 *   qualquer uso do service_role, e o ciclo regular nao e alterado.
 * - Segredo interno (`x-sicoob-internal-secret`): lote dos vencidos, com a mesma
 *   regra de elegibilidade do `send-scheduled-reports`.
 *
 * Esta funcao NAO tem cron: o job `scheduled-reports-worker` aponta para
 * `send-scheduled-reports`. Agendar as duas faria o mesmo relatorio sair duas
 * vezes (travado em tests/scenarios/followup-auditoria-cron.mjs).
 */
const BATCH_LIMIT = 20;
const MAX_BODY_BYTES = 4096;

interface CorpoDeEnvioManual {
  report_id: string;
}

type ReportRow = ScheduledReportRow & {
  is_active: boolean;
  last_sent_at: string | null;
  next_run_at: string;
  created_at: string;
};

function buildBatchDependencies(
  supabase: SupabaseClient,
  resendKey: string | undefined,
  now: Date,
  manual: boolean,
) {
  const nowIso = now.toISOString();
  return {
    decide: async (report: ReportRow) => {
      // Agendamento de usuário revogado, conta inativada ou e-mail desatualizado
      // ficaria vencido encabeçando o lote para sempre. A decisão é binária:
      // entregar ou desativar.
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", report.user_id)
        .limit(1);
      if (rolesError) throw rolesError;

      // O trigger `trg_validate_report_email` só valida no INSERT/UPDATE: se o
      // usuário trocou de e-mail depois de agendar, `email_to` está velho e a
      // caixa pode pertencer a outra pessoa. `is_active` entra porque inativar a
      // conta não remove os papéis do usuário.
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("email, is_active")
        .eq("user_id", report.user_id)
        .maybeSingle();
      if (profileError) throw profileError;

      return decideScheduledReportEligibility({
        hasRole: Array.isArray(roles) && roles.length > 0,
        profileActive: profile?.is_active ?? null,
        profileEmail: profile?.email ?? null,
        emailTo: report.email_to,
      });
    },
    // O motivo vai para `filters.deactivated_reason`: é ele que a tela mostra
    // como "Pausado: <motivo>" para o dono reativar.
    deactivate: async (report: ReportRow, reason: string) => {
      const { error: deactivateError } = await supabase
        .from("scheduled_reports")
        .update({
          is_active: false,
          filters: { ...(report.filters ?? {}), deactivated_reason: reason },
          updated_at: nowIso,
        })
        .eq("id", report.id);
      if (deactivateError) throw deactivateError;
    },
    deliver: (report: ReportRow) => {
      // A janela fecha onde o ciclo anterior fechou (last_sent_at).
      const previousRun = report.last_sent_at ? new Date(report.last_sent_at) : null;
      // Lote: a chave é a mesma do `send-scheduled-reports` (mesmo ciclo = mesmo
      // e-mail, mesmo que os dois workers rodem). Manual: uma por minuto.
      const idempotencyScope = manual
        ? buildManualIdempotencyScope(report.id, now)
        : `scheduled-report:${report.id}:${report.next_run_at}`;
      const emailProvider = resendKey
        ? async (html: string) => {
          await sendScheduledReportEmail({
            apiKey: resendKey,
            to: report.email_to,
            subject: `Relatório — ${report.report_name}`,
            html,
            idempotencyKey: buildScheduledReportIdempotencyKey(idempotencyScope),
          }, () => Promise.resolve());
        }
        : null;
      return deliverScheduledReport(report, emailProvider, {
        generateData: () => generateScheduledReportHtml(supabase, report, now, previousRun),
        persistSent: async () => {
          // Manual não avança `next_run_at`: o clique não pode pular o próximo
          // relatório agendado.
          const patch = manual
            ? buildManualSentPatch(nowIso)
            : {
              last_sent_at: nowIso,
              next_run_at: calculateNextRun(
                report.frequency,
                now,
                getAnchorDay(report.next_run_at, report.created_at),
              ).toISOString(),
              updated_at: nowIso,
            };
          const { data: updatedReport, error } = await supabase
            .from("scheduled_reports")
            .update(patch)
            .eq("id", report.id)
            .eq("user_id", report.user_id)
            .select("id")
            .maybeSingle();
          if (error) throw error;
          if (!updatedReport) {
            throw new Error("Agendamento nao encontrado para confirmar o envio.");
          }
        },
      });
    },
  };
}

Deno.serve(withStructuredLogging("process-scheduled-reports", async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // PLC-38: endpoint publico com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "process-scheduled-reports", publicEndpointBudgets.generic);
  if (limitado) return limitado;

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "metodo_nao_permitido" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

  // Sem o cabeçalho do segredo interno o chamador é um usuário logado
  // ("Enviar agora"); com ele, o segredo é validado antes de qualquer service_role.
  if (!req.headers.has("x-sicoob-internal-secret")) {
    try {
      const auth = await authorize(req);
      if (!auth.ok) return auth.response;
      const resendKey = Deno.env.get("RESEND_API_KEY");

      // Corpo mínimo ({ report_id }): leitura com teto, sem confiar no content-length.
      // O teto fica ANTES do contrato de propósito: `parseContractBody` lê o
      // corpo inteiro, e aqui o chamador é público (só o JWT adiante). Corpo
      // truncado vira JSON quebrado e cai no mesmo 400 report_id_invalido.
      const body = await readLimitedBody(req.body, MAX_BODY_BYTES);
      const contrato = await parseContractBody<CorpoDeEnvioManual>(
        new Request(req.url, {
          method: req.method,
          headers: req.headers,
          body: decodeLimitedBody(body),
        }),
        z,
        EDGE_CONTRACTS["process-scheduled-reports"],
        {
          corsHeaders,
          legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["process-scheduled-reports"],
        },
      );
      if (!contrato.ok) return contrato.response;

      return await executeManualSend<ReportRow>(contrato.data, {
        userId: auth.user.id,
        // Cliente do usuário: a RLS (auth.uid() = user_id) é a primeira barreira.
        loadOwnReport: async (reportId) => {
          const { data, error } = await auth.supabaseUser
            .from("scheduled_reports")
            .select("*")
            .eq("id", reportId)
            .eq("user_id", auth.user.id)
            .maybeSingle();
          if (error) throw error;
          return (data as ReportRow | null) ?? null;
        },
        limitRate: (reportId) =>
          guardPublicEndpoint(
            req,
            "process-scheduled-reports:manual",
            MANUAL_SEND_BUDGET,
            `scheduled-report:${reportId}`,
          ),
        // service_role só entra aqui, depois da posse provada pelo executeManualSend.
        deliver: async (report) => {
          const [outcome] = await runScheduledReportBatch(
            [report],
            buildBatchDependencies(auth.supabaseAdmin, resendKey, new Date(), true),
          );
          return outcome ?? { id: report.id, status: "error", error: "erro_interno" };
        },
      }, contractResponseHeaders(contrato.version, corsHeaders));
    } catch (err) {
      console.error("process-scheduled-reports manual error:", err);
      return new Response(JSON.stringify({ error: "erro_interno" }), { status: 500, headers: jsonHeaders });
    }
  }

  const denied = await requireInternalService(req);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const supabase = createClient(supabaseUrl, supabaseKey);
    const now = new Date();

    // `limit` evita que a rodada cresça sem teto quando muitos agendamentos
    // vencem no mesmo minuto; o que sobrar cai na próxima rodada.
    const { data: dueReports, error: fetchError } = await supabase
      .from("scheduled_reports")
      .select("*")
      .eq("is_active", true)
      .lte("next_run_at", now.toISOString())
      .order("next_run_at", { ascending: true })
      .limit(BATCH_LIMIT);

    if (fetchError) throw fetchError;

    if (!dueReports || dueReports.length === 0) {
      return new Response(JSON.stringify({ processed: 0, message: "Nenhum relatório pendente" }), {
        headers: jsonHeaders,
      });
    }

    const results = await runScheduledReportBatch(
      dueReports as ReportRow[],
      buildBatchDependencies(supabase, resendKey, now, false),
    );

    const blocked = results.filter((result) => result.status === "blocked").length;
    return new Response(
      JSON.stringify({ processed: results.length, results }),
      { status: blocked > 0 ? 503 : 200, headers: jsonHeaders },
    );
  } catch (err) {
    console.error("process-scheduled-reports error:", err);
    return new Response(JSON.stringify({ error: "erro_interno" }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
}));
