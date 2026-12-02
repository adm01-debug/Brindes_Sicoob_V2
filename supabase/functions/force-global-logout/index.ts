import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";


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

Deno.serve(async (req) => {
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

    // Parse confirmation
    let body: { confirm?: string } = {};
    try {
      body = await req.json();
    } catch {
      return jsonRes({ error: "Body inválido" }, 400);
    }

    if (body.confirm !== "FORCE_LOGOUT_ALL") {
      return jsonRes({ error: 'Confirmação inválida. Envie {"confirm": "FORCE_LOGOUT_ALL"}' }, 400);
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
        if (signOutErr) {
          errors++;
        } else {
          totalSignedOut++;
        }
      }

      if (users.length < perPage) break;
      page++;
    }

    // Log to audit
    await supabaseAdmin.from("admin_audit_log").insert({
      user_id: caller.id,
      action: "force_global_logout",
      resource_type: "auth",
      details: { signed_out: totalSignedOut, errors, kept_caller: caller.id },
      ip_address: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
      user_agent: req.headers.get("user-agent") || null,
    });

    return jsonRes({ success: true, signed_out: totalSignedOut, errors });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro interno";
    return jsonRes({ error: msg }, 500);
  }
});
