import { authorize } from "../_shared/authorize.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { contractResponseHeaders, parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

interface CorpoDeIntegridade {
  emails: string[];
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "auth-integrity-check", requestId, req });

  try {
    const actor = await authorize(req, { requireRole: "dev", requireAal2: true });
    if (!actor.ok) return actor.response;

    // Validação de entrada = 400; falha da RPC/infra = 500 (catch abaixo).
    // O contrato entra depois do `authorize` de propósito: quem não é dev com
    // AAL2 recebe 403 e não aprende a forma do corpo.
    const contrato = await parseContractBody<CorpoDeIntegridade>(
      req,
      z,
      EDGE_CONTRACTS["auth-integrity-check"],
      {
        corsHeaders,
        requestId,
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["auth-integrity-check"],
      },
    );
    if (!contrato.ok) return log.respond(contrato.response);
    const emails = contrato.data.emails;
    if (
      !Array.isArray(emails) ||
      emails.length === 0 ||
      emails.length > 20 ||
      !emails.every((email) => typeof email === "string" && email.length > 0 && email.length <= 254)
    ) {
      log.warn("invalid_input", { emails_count: Array.isArray(emails) ? emails.length : null });
      return log.respond(new Response(
        JSON.stringify({ error: "Informe de 1 a 20 e-mails (até 254 caracteres cada)." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
      ));
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    log.info("check_started", { emails_count: emails.length });
    
    const { data: integrityData, error: rpcError } = await supabase.rpc("get_test_auth_integrity", {
      test_emails: emails
    });

    if (rpcError) {
      log.error("rpc_failed", { err: rpcError });
      throw rpcError;
    }

    const results: Record<string, { isValid: boolean; reason?: string }> = {};

    (integrityData ?? []).forEach((row: any) => {
      if (!row.exists_in_users) {
        results[row.email] = { isValid: false, reason: "Inexistente" };
      } else if (!row.has_identities) {
        results[row.email] = { isValid: false, reason: "Órfão (sem identidades)" };
      } else {
        results[row.email] = { isValid: true };
      }
    });

    log.info("check_ok", { results_count: Object.keys(results).length });

    return log.respond(new Response(JSON.stringify(results), {
      headers: contractResponseHeaders(contrato.version, corsHeaders),
      status: 200,
    }));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha no diagnóstico";
    log.error("check_failed", { err: message });
    return log.respond(new Response(JSON.stringify({ error: "Falha no diagnóstico de autenticação" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    }));
  }
});