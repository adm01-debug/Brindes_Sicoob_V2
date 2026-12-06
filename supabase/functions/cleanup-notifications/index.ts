import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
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

    const stats = {
      deleted_read_old: 0,
    };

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
    stats.deleted_read_old = -1; // RPC devolve VOID: sem contagem

    return new Response(
      JSON.stringify({ 
        success: true, 
        timestamp: new Date().toISOString(),
        stats 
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
});
