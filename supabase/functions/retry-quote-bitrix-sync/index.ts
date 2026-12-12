import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";

/**
 * EDG-12 (fatia final) — reenvio automático de orçamentos com sync Bitrix
 * falhado (n8n recusou ou circuito aberto). Disparada só por cron
 * (dispatch_quote_bitrix_retry, migration 20261212020000) via segredo
 * interno; não tem rota de usuário nem botão — o botão manual existente
 * (sync-quote-bitrix chamado direto da tela) continua igual.
 *
 * Por quote_id: reinvoca sync-quote-bitrix (mesmo segredo interno), que já
 * sabe como montar o payload, assinar o webhook e gravar sucesso/nova falha
 * via record_quote_bitrix_sync / record_quote_bitrix_sync_failure. Esta
 * função só decide QUAIS orçamentos tentar de novo (list_quotes_due_for_bitrix_retry)
 * e delega o COMO para o handler já testado.
 */
const BATCH_LIMIT = 20;

Deno.serve(async (req: Request) => {
  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "retry-quote-bitrix-sync", requestId, req });
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const denied = await requireInternalService(req);
  if (denied) return denied;

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const internalSecret = Deno.env.get("INTERNAL_FUNCTION_SECRET");
  if (!supabaseUrl || !serviceKey || !internalSecret) {
    return log.respond(new Response(JSON.stringify({ error: "servico_nao_configurado" }), { status: 503, headers: jsonHeaders }));
  }

  try {
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const { data: dueQuotes, error: fetchError } = await admin.rpc("list_quotes_due_for_bitrix_retry", { p_limit: BATCH_LIMIT });
    if (fetchError) throw fetchError;

    const quotes = (dueQuotes ?? []) as { quote_id: string }[];
    if (!quotes.length) {
      return log.respond(new Response(JSON.stringify({ processed: 0 }), { headers: jsonHeaders }));
    }

    log.info("retry_batch_start", { count: quotes.length });

    const results: { quote_id: string; status: "synced" | "failed"; error?: string }[] = [];
    for (const row of quotes) {
      try {
        const response = await fetch(`${supabaseUrl}/functions/v1/sync-quote-bitrix`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-sicoob-internal-secret": internalSecret,
          },
          body: JSON.stringify({ quoteId: row.quote_id }),
        });
        if (response.ok) {
          results.push({ quote_id: row.quote_id, status: "synced" });
        } else {
          const body = await response.json().catch(() => ({}));
          results.push({ quote_id: row.quote_id, status: "failed", error: (body as { error?: string })?.error });
        }
      } catch (err) {
        results.push({ quote_id: row.quote_id, status: "failed", error: err instanceof Error ? err.message : String(err) });
      }
    }

    log.info("retry_batch_done", {
      processed: results.length,
      synced: results.filter((result) => result.status === "synced").length,
    });

    return log.respond(new Response(JSON.stringify({ processed: results.length, results }), { headers: jsonHeaders }));
  } catch (err) {
    log.error("retry_batch_error", { err });
    return log.respond(new Response(JSON.stringify({ error: "erro_interno" }), { status: 500, headers: jsonHeaders }));
  }
});