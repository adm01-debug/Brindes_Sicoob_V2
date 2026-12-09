import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { authorize } from "../_shared/authorize.ts";
import { getCorsHeaders } from "../_shared/cors.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, supabaseKey);

// A senha de teste é obrigatoriamente injetada no ambiente de construção. Um
// fallback previsível permitiria redefinir contas conhecidas após um deploy.
const TEST_PASSWORD = Deno.env.get("SICOOB_TEST_USER_PASSWORD");

// Papéis do enum app_role (hierarquia: dev > gestor_compras > comprador_singular >
// gerente_pa > comprador_pac). Não existe papel de nível Central: a Central é só
// organização (sicoob_centrais) acima da Singular.
const TEST_USERS_CONFIG = [
  {
    id: "00000000-0000-0000-0000-000000000004",
    email: Deno.env.get("SICOOB_TEST_EMAIL_PA") || "pa@teste.com",
    full_name: "Usuário PA Teste",
    role: "gerente_pa",
    cooperativa_id: "00000000-0000-0000-0000-000000000002",
    pa_id: "00000000-0000-0000-0000-000000000003"
  },
  {
    id: "00000000-0000-0000-0000-000000000005",
    email: Deno.env.get("SICOOB_TEST_EMAIL_SINGULAR") || "singular@teste.com",
    full_name: "Usuário Singular Teste",
    role: "comprador_singular",
    cooperativa_id: "00000000-0000-0000-0000-000000000002",
    pa_id: null
  },
  {
    id: "00000000-0000-0000-0000-000000000006",
    email: Deno.env.get("SICOOB_TEST_EMAIL_CENTRAL") || "central@teste.com",
    full_name: "Usuário Central Teste",
    role: "gestor_compras",
    cooperativa_id: "00000000-0000-0000-0000-000000000002",
    pa_id: null
  },
  {
    id: "00000000-0000-0000-0000-000000000007",
    email: Deno.env.get("SICOOB_TEST_EMAIL_GESTOR") || "gestor@teste.com",
    full_name: "Usuário Gestor Teste",
    role: "supervisor",
    cooperativa_id: null,
    pa_id: null
  }
];

async function ensureTestUser(
  user: (typeof TEST_USERS_CONFIG)[number],
  stats: any,
  log: any,
  password: string,
) {
  log.debug("ensuring_user", { email: user.email });

  // Conta já existente nunca é apagada: só tem a senha redefinida (updateUserById).
  const { data: existente } = await supabase.auth.admin.getUserById(user.id);
  let jaExiste = !!existente?.user;

  if (!jaExiste) {
    const { error: createError } = await supabase.auth.admin.createUser({
      id: user.id,
      email: user.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: user.full_name },
    });
    if (!createError) {
      stats.recreated.push(user.email);
      return;
    }
    // Corrida: a conta apareceu entre a consulta e a criação.
    jaExiste = createError.message.includes("already registered") || createError.message.includes("duplicate");
    if (!jaExiste) {
      stats.failures.push({ email: user.email, error: createError.message });
      log.error("user_create_failed", { email: user.email, err: createError });
      throw createError;
    }
  }

  const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
    password,
    email_confirm: true,
    user_metadata: { full_name: user.full_name },
  });
  if (updateError) {
    stats.failures.push({ email: user.email, error: updateError.message });
    log.error("user_update_failed", { email: user.email, err: updateError });
    throw updateError;
  }
  stats.updated.push(user.email);
}

Deno.serve(async (req) => {
  // O botão de /admin/qa/preflight chama esta edge do navegador: CORS por origem.
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "sicoob-seed", requestId, req });
  log.info("seed_start");

  const auth = await authorize(req, { requireRole: "dev", enforceServerSide: true, requireAal2: true });
  if (!auth.ok) return log.respond(auth.response);
  if (!TEST_PASSWORD) {
    return log.respond(new Response(JSON.stringify({ error: "test_password_not_configured" }), {
      status: 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    }));
  }

  const stats = {
    recreated: [] as string[],
    updated: [] as string[],
    failures: [] as any[]
  };

  try {
    // 1. Criar/Atualizar Central e Singular (a Central vive em sicoob_centrais)
    const { error: errorCentral } = await supabase
      .from("sicoob_centrais")
      .upsert({ id: "00000000-0000-0000-0000-000000000001", name: "CENTRAL TESTE", code: "0001" });
    if (errorCentral) throw errorCentral;

    const { error: errorCoop } = await supabase
      .from("cooperativas")
      .upsert({
        id: "00000000-0000-0000-0000-000000000002",
        nome: "SINGULAR TESTE",
        codigo: "0002",
        central_id: "00000000-0000-0000-0000-000000000001",
      });
    if (errorCoop) throw errorCoop;

    // 2. Criar/Atualizar PA
    const { error: errorPA } = await supabase
      .from("postos_atendimento")
      .upsert([
        { id: "00000000-0000-0000-0000-000000000003", cooperativa_id: "00000000-0000-0000-0000-000000000002", nome: "PA TESTE 01", codigo: "01" },
      ]);
    if (errorPA) throw errorPA;

    // 3. Usuários de Teste
    for (const user of TEST_USERS_CONFIG) {
      await ensureTestUser(user, stats, log, TEST_PASSWORD);

      // Limpa profiles duplicados por email
      await supabase.from("profiles").delete().eq("email", user.email).neq("user_id", user.id);

      // Upsert no Profile
      const { error: profileError } = await supabase
        .from("profiles")
        .upsert({
          user_id: user.id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          cooperativa_id: user.cooperativa_id,
          pa_id: user.pa_id,
          is_active: true
        }, { onConflict: 'user_id' });

      if (profileError) throw profileError;

      // user_roles é a fonte de verdade de papel (o gatilho de novo usuário grava 'vendedor')
      const { error: roleDeleteError } = await supabase.from("user_roles").delete().eq("user_id", user.id);
      if (roleDeleteError) throw roleDeleteError;
      const { error: roleError } = await supabase
        .from("user_roles")
        .upsert({ user_id: user.id, role: user.role }, { onConflict: "user_id,role" });
      if (roleError) throw roleError;
    }

    // 4. Garantir Orçamento Mensal para PA de Teste
    const { error: budgetError } = await supabase
      .from("pa_budgets")
      .upsert({
        pa_id: "00000000-0000-0000-0000-000000000003",
        ano: new Date().getFullYear(),
        mes: new Date().getMonth() + 1,
        verba_total: 50000.0,
        verba_consumida: 0.0,
        limite_alcada: 10000.0
      }, { onConflict: 'pa_id,ano,mes' });
    if (budgetError) throw budgetError;

    // Registrar log de auditoria
    // admin_audit_log exige user_id e resource_type; sem eles (e com uma coluna
    // que a tabela não tem) o insert falhava em silêncio e nada era auditado.
    const { error: auditError } = await supabase.from("admin_audit_log").insert({
      user_id: auth.user.id,
      action: "sicoob_seed_operation",
      resource_type: "system_seed",
      details: stats,
      ip_address: req.headers.get("x-real-ip") || "127.0.0.1",
    });
    if (auditError) log.error("audit_failed", { err: auditError });

    log.info("seed_success", { stats });

    return log.respond(new Response(JSON.stringify({ 
      message: "Seed finalizado com sucesso",
      report: stats,
      config_source: "env_vars"
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    }));
  } catch (err) {
    log.error("seed_failed", { err });
    const partialReport = {
      updated: stats.updated,
      recreated: stats.recreated,
      failures: stats.failures.map(({ email }) => ({ email, error: "operation_failed" })),
    };
    return log.respond(new Response(JSON.stringify({ error: "seed_failed", partial_report: partialReport }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    }));
  }
});
