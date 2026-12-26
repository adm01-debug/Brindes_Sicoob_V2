// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import {
  contractResponseHeaders,
  parseContractBody,
  type ContractVersion,
} from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

interface CorpoDeLogout {
  confirm?: string;
  scope?: string | null;
  cooperativa_id?: string | null;
}


/**
 * Fabrica do auxiliar de resposta, ligada aos cabecalhos DAQUELA requisicao.
 *
 * Antes, `corsHeaders` era um `let` de escopo de MODULO reatribuido a cada
 * requisicao, e o auxiliar lia essa variavel compartilhada. Em Deno o laco de
 * eventos e unico: entre a atribuicao e a resposta existe `await`, e nesse
 * intervalo outra requisicao sobrescreve a variavel — a resposta de A sai com o
 * `Access-Control-Allow-Origin` de B. Medido em 02/12/2026 em 12 funcoes, com
 * janelas de 5 a 39 `await`.
 *
 * Nao e roubo de dado entre origens: `getCorsHeaders` so devolve origem da
 * allowlist, e origem desconhecida recebe o fallback. O efeito e falha
 * INTERMITENTE de CORS — o navegador bloqueia a resposta porque o cabecalho nao
 * corresponde a quem pediu. Da chamado de "as vezes nao carrega" que ninguem
 * reproduz.
 *
 * A fabrica mantem todos os pontos de chamada intactos: o `const` dentro do
 * handler tem o mesmo nome do auxiliar de antes.
 */
function criarJsonRes(corsHeaders: Record<string, string>) {
  return (body: unknown, status = 200) => {
    return new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  };
}



/**
 * Revogacao seletiva: derruba apenas quem pertence a uma unidade (cooperativa).
 * O caminho global continua sendo o padrao; este ramo so roda com
 * `scope: "cooperativa"` e passa pela mesma checagem de perfil privilegiado.
 */
async function revogarSessoesDaUnidade(
  supabaseAdmin: any,
  callerId: string,
  cooperativaId: string,
  req: Request,
  jsonRes: (body: unknown, status?: number) => Response,
  version: ContractVersion,
) {
  const { data: membros, error: membrosError } = await supabaseAdmin
    .from("profiles")
    .select("user_id")
    .eq("cooperativa_id", cooperativaId);
  if (membrosError) return jsonRes({ error: membrosError.message }, 500);

  const alvos = ((membros ?? []) as Array<{ user_id: string }>).map((m) => m.user_id);
  if (alvos.length === 0) {
    return jsonRes({ error: "Nenhum usuario vinculado a esta cooperativa" }, 400);
  }

  let revogados = 0;
  let falhas = 0;
  for (const membroId of alvos) {
    if (membroId === callerId) continue;
    const { error: signOutErr } = await supabaseAdmin.auth.admin.signOut(membroId, "global");
    if (signOutErr) falhas++;
    else revogados++;
  }

  await registrarAuditoriaSeletiva(supabaseAdmin, req, callerId, cooperativaId, {
    alvos: alvos.length,
    revogados,
    falhas,
  });

  return new Response(
    JSON.stringify({ success: true, scope: "cooperativa", cooperativa_id: cooperativaId, signed_out: revogados, errors: falhas }),
    { status: 200, headers: contractResponseHeaders(version, getCorsHeaders(req)) },
  );
}

Deno.serve(withStructuredLogging("force-global-logout", async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: getCorsHeaders(req) });
  }

  const corsHeaders = getCorsHeaders(req);

  const jsonRes = criarJsonRes(corsHeaders);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // Verify caller is admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonRes({ error: "Não autorizado" }, 401);

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller }, error: callerError } = await callerClient.auth.getUser();
    if (callerError || !caller) return jsonRes({ error: "Não autorizado" }, 401);

    const { data: callerRoles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id);

    const roles = (callerRoles ?? []).map((r: { role: string }) => r.role);
    const isPrivileged =
      roles.includes("admin") ||
      roles.includes("supervisor") ||
      roles.includes("dev");

    if (!isPrivileged) {
      return jsonRes({ error: "Apenas administradores ou desenvolvedores podem forçar logout global" }, 403);
    }

    // Parse confirmation — depois da checagem de perfil privilegiado de
    // propósito: quem não é admin/dev recebe 403 e não aprende a forma do corpo.
    const contrato = await parseContractBody<CorpoDeLogout>(
      req,
      z,
      EDGE_CONTRACTS["force-global-logout"],
      {
        corsHeaders,
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["force-global-logout"],
      },
    );
    if (!contrato.ok) return contrato.response;
    const body = contrato.data;

    if (body.scope === "cooperativa") {
      if (body.confirm !== "FORCE_LOGOUT_COOPERATIVA") {
        return jsonRes({ error: "Confirmacao invalida. Envie {\"confirm\": \"FORCE_LOGOUT_COOPERATIVA\"}" }, 400);
      }
      const cooperativaId = (body.cooperativa_id ?? "").trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cooperativaId)) {
        return jsonRes({ error: "Informe uma cooperativa valida" }, 400);
      }
      return revogarSessoesDaUnidade(supabaseAdmin, caller.id, cooperativaId, req, jsonRes, contrato.version);
    }

    if (body.confirm !== "FORCE_LOGOUT_ALL") {
      return jsonRes({ error: 'Confirmacao invalida. Envie {"confirm": "FORCE_LOGOUT_ALL"}' }, 400);
    }

    // List all users and sign them out (exclude caller to keep current admin session)
    let totalSignedOut = 0;
    let errors = 0;
    let page = 1;
    const perPage = 1000;

    while (true) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
      if (error) {
        return jsonRes({ error: error.message }, 500);
      }

      const users = data?.users || [];
      if (users.length === 0) break;

      for (const u of users) {
        if (u.id === caller.id) continue;
        const { error: signOutErr } = await supabaseAdmin.auth.admin.signOut(u.id, "global");
        if (signOutErr) errors++;
        else totalSignedOut++;
      }

      if (users.length < perPage) break;
      page++;
    }

    await supabaseAdmin.from("admin_audit_log").insert({
      user_id: caller.id,
      action: "force_global_logout",
      resource_type: "auth",
      details: { signed_out: totalSignedOut, errors, kept_caller: caller.id },
      ip_address: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
      user_agent: req.headers.get("user-agent") || null,
    });

    return new Response(JSON.stringify({ success: true, signed_out: totalSignedOut, errors }), {
      status: 200,
      headers: contractResponseHeaders(contrato.version, corsHeaders),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro interno";
    return jsonRes({ error: msg }, 500);
  }
}));

/** Grava o evento de revogacao por unidade sem competir com o contrato do caminho global. */
async function registrarAuditoriaSeletiva(
  supabaseAdmin: any,
  req: Request,
  callerId: string,
  cooperativaId: string,
  resumo: { alvos: number; revogados: number; falhas: number },
) {
  await supabaseAdmin.from("admin_audit_log").insert({
    user_id: callerId,
    action: "force_logout_cooperativa",
    resource_type: "auth",
    details: {
      cooperativa_id: cooperativaId,
      alvos: resumo.alvos,
      revogados: resumo.revogados,
      errors: resumo.falhas,
      kept_caller: callerId,
    },
    ip_address: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
    user_agent: req.headers.get("user-agent") || null,
  });
}
