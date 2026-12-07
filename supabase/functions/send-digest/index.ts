/**
 * EDG-22: gera os resumos (digests) de notificacoes.
 *
 * Antes esta funcao lia as notificacoes nao lidas, agrupava num Map e
 * descartava tudo -- respondia `users_with_unread` sem gravar nada. Como
 * ninguem mais criava linha em `notification_digests`, a tabela estava com 0
 * linhas em producao: quem ligava o resumo diario na UI nunca recebia e-mail.
 *
 * Agora ela chama `build_pending_digests()`, que monta uma linha 'pending' por
 * usuario com a preferencia ligada (sem novidade na janela => nao cria). O
 * envio em si continua em dispatch-notification-queue/queue-runner.ts, que ja
 * respeita canais, DND e marca o digest como enviado.
 *
 * Chamada pelo pg_cron (`digest-notifications`), uma vez por dia.
 */
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";

const FN = "send-digest";

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  const logger = createStructuredLogger({ fn: FN, requestId: getOrCreateRequestId(req), req });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }

  const limitado = await guardPublicEndpoint(req, FN, publicEndpointBudgets.generic);
  if (limitado) return limitado;

  if (req.method !== "POST") {
    return json(req, { error: "metodo_nao_permitido" }, 405);
  }

  const denied = await requireInternalService(req);
  if (denied) return denied;

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data, error } = await supabase.rpc("build_pending_digests");
    if (error) throw error;

    const resultado = (Array.isArray(data) ? data[0] : data) ?? {};
    logger.info("digests_gerados", {
      criados: resultado.digests_criados ?? 0,
      avaliados: resultado.usuarios_avaliados ?? 0,
    });

    return json(req, {
      success: true,
      digests_created: resultado.digests_criados ?? 0,
      users_evaluated: resultado.usuarios_avaliados ?? 0,
    });
  } catch (erro) {
    logger.error("falha_gerar_digests", { erro: (erro as Error).message });
    return json(req, { error: "erro_interno" }, 500);
  }
});
