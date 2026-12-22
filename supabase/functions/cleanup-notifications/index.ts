// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { getCorsHeaders } from "../_shared/cors.ts";

Deno.serve(withStructuredLogging("cleanup-notifications", async (req) => {
  // EDG-39: CORS por requisicao pela allowlist compartilhada, sem curinga.
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {

  // PLC-38: endpoint publico com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "cleanup-notifications", publicEndpointBudgets.generic);
  if (limitado) return limitado;
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'metodo_nao_permitido' }), {
      status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  const denied = await requireInternalService(req);
  if (denied) return denied;

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // EDG-26: o RPC devolve VOID, entao nao ha contagem real. Antes, erro de
    // limpeza so virava console.warn e a funcao respondia success:true — o
    // cron ficava verde para sempre enquanto nada era apagado.
    const { error: cleanupError } = await supabase.rpc('cleanup_old_notifications');

    if (cleanupError) {
      console.error('cleanup_old_notifications falhou:', cleanupError.message);
      return new Response(
        JSON.stringify({
          success: false,
          error: 'limpeza_falhou',
          detail: cleanupError.message,
          timestamp: new Date().toISOString(),
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    // RPC devolve VOID: nao existe contagem real para reportar.
    return new Response(
      JSON.stringify({ 
        success: true, 
        timestamp: new Date().toISOString(),
        contagem: 'nao_disponivel'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Cleanup error:', error);
    return new Response(
      JSON.stringify({ error: 'erro_interno' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}));
