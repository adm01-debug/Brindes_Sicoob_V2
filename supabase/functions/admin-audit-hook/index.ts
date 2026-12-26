import { withStructuredLogging } from "../_shared/structured-logger.ts";
import { getCorsHeaders, handleCorsPreflightIfNeeded } from "../_shared/cors.ts";
// Contrato de entrada: `action` e `resource_type` são NOT NULL em
// admin_audit_log, então corpo sem event_type/entity_type sempre falhava — só
// que no INSERT, depois do hash, caindo no catch genérico como
// 400 request_failed, sem dizer ao chamador qual campo faltou.
import { parseContractBody, contractResponseHeaders } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import { crypto } from "https://deno.land/std@0.177.0/crypto/mod.ts";
import { encode as hexEncode } from "https://deno.land/std@0.177.0/encoding/hex.ts";

interface CorpoDeAuditoria {
  event_type: string
  entity_type: string
  entity_id?: string | null
  payload?: unknown
  previous_state?: unknown
  metadata?: Record<string, unknown> | null
}

async function hash(data: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  return new TextDecoder().decode(hexEncode(new Uint8Array(hashBuffer)));
}

serve(withStructuredLogging("admin-audit-hook", async (req) => {
  const preflight = handleCorsPreflightIfNeeded(req);
  if (preflight) {
    return preflight
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
        status: 401,
      })
    }

    // Validação depois da autenticação de propósito: quem não está autenticado
    // recebe 401 e não aprende a forma do corpo.
    const contrato = await parseContractBody<CorpoDeAuditoria>(
      req,
      z,
      EDGE_CONTRACTS['admin-audit-hook'],
      {
        corsHeaders: getCorsHeaders(req),
        // A v1 segue respondendo 400 {"error":"request_failed"}, como antes:
        // o front (src/utils/adminAudit.ts:53) só registra o erro no console.
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES['admin-audit-hook'],
      },
    )
    if (!contrato.ok) return contrato.response
    const { event_type, entity_type, entity_id, payload, previous_state, metadata } = contrato.data
    const traceparent = req.headers.get('traceparent')

    // Fetch previous log hash for chaining
    const { data: prevLog } = await supabaseClient
      .from('admin_audit_log')
      .select('current_hash')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const previous_hash = prevLog?.current_hash || '0'.repeat(64);
    
    // Create new data payload for hashing
    const logData = JSON.stringify({
      user_id: user.id,
      event_type,
      entity_type,
      entity_id,
      payload,
      previous_hash,
      timestamp: new Date().toISOString()
    });

    const current_hash = await hash(logData);

    // admin_audit_log real não tem event_type/entity_type/entity_id/new_data/
    // old_data/metadata como colunas soltas (esse INSERT falhava sempre,
    // silenciosamente, no cliente) — schema real: action, resource_type,
    // resource_id, ip_address, source (colunas) + details (JSONB), igual ao
    // padrão já usado em useDiscountApproval.ts e em _shared/audit-log.ts.
    const { error: insertError } = await supabaseClient
      .from('admin_audit_log')
      .insert({
        user_id: user.id,
        action: event_type,
        resource_type: entity_type,
        resource_id: entity_id,
        previous_hash,
        current_hash,
        ip_address: req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for'),
        source: 'admin-audit-hook-v2',
        details: {
          new_data: payload,
          old_data: previous_state,
          metadata: {
            ...metadata,
            user_email: user.email,
            traceparent: traceparent,
            timestamp: new Date().toISOString()
          }
        }
      })

    if (insertError) throw insertError

    return new Response(JSON.stringify({ success: true, hash: current_hash }), {
      headers: contractResponseHeaders(contrato.version, getCorsHeaders(req)),
      status: 200,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[admin-audit-hook] request_failed', message);
    return new Response(JSON.stringify({ error: 'request_failed' }), {
      headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
      status: 400,
    })
  }
}))
