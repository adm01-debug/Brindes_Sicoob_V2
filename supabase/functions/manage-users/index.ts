// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders, handleCorsPreflightIfNeeded } from '../_shared/cors.ts';
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { z } from "npm:zod@3.23.8";
import { castRpcResult } from "../_shared/supabase-client-adapter.ts";
import { bearerToken, checkAal2 } from "../_shared/mfa.ts";

const uuidSchema = z.string().uuid();
const emailSchema = z.string().email().max(255);
// Hierarquia atual: dev > supervisor > vendedor (=agente). admin/manager
// permanecem aceitos como aliases legados de supervisor.
const roleSchema = z.enum(['dev', 'supervisor', 'vendedor', 'admin', 'manager']);
const promotionRoleSchema = z.enum(['supervisor', 'vendedor']);

const CreateSchema = z.object({
  action: z.literal('create'),
  email: emailSchema,
  password: z.string().min(8).max(128),
  full_name: z.string().max(200).optional().default(''),
  role: roleSchema.optional(),
});

const UpdateEmailSchema = z.object({
  action: z.literal('update_email'),
  user_id: uuidSchema,
  new_email: emailSchema,
});

const UpdatePasswordSchema = z.object({
  action: z.literal('update_password'),
  user_id: uuidSchema,
  new_password: z.string().min(8).max(128),
});

const DeleteSchema = z.object({
  action: z.literal('delete'),
  user_id: uuidSchema,
});

/**
 * Promoção de papel (agente <-> supervisor) com step-up:
 * exige a senha do próprio caller + justificativa que vai para auditoria.
 */
const PromoteRoleSchema = z.object({
  action: z.literal('promote_role'),
  user_id: uuidSchema,
  new_role: promotionRoleSchema,
  caller_password: z.string().min(1).max(128),
  reason: z.string().trim().min(10, 'Justificativa muito curta').max(500),
});

/**
 * DB-31: promover/rebaixar Dev não é promoção comum — dev vê e altera tudo no
 * ecossistema. Por isso é um fluxo dedicado que exige o token de step-up
 * (`consume_step_up_token` com ação `promote_dev`/`demote_dev`), e não só a
 * senha: o token só existe depois de senha + código do segundo fator.
 */
const PromoteDevSchema = z.object({
  action: z.literal('promote_dev'),
  user_id: uuidSchema,
  step_up_token: z.string().min(32).max(256),
  reason: z.string().trim().min(10, 'Justificativa muito curta').max(500),
});

const DemoteDevSchema = z.object({
  action: z.literal('demote_dev'),
  user_id: uuidSchema,
  step_up_token: z.string().min(32).max(256),
  reason: z.string().trim().min(10, 'Justificativa muito curta').max(500),
});

const PayloadSchema = z.discriminatedUnion('action', [
  CreateSchema,
  UpdateEmailSchema,
  UpdatePasswordSchema,
  DeleteSchema,
  PromoteRoleSchema,
  PromoteDevSchema,
  DemoteDevSchema,
]);

/**
 * admin e manager sao aliases legados de supervisor (ver comentario de roleSchema).
 * Sem papel gravado, o padrao do banco e vendedor.
 */
function normalizeRole(role: string | null | undefined): string {
  if (!role) return 'vendedor';
  return role === 'admin' || role === 'manager' ? 'supervisor' : role;
}

const DEV_ONLY_ERROR =
  'O papel Dev só pode ser alterado por outro Dev, com confirmação dupla (senha + segundo fator)';

function jsonRes(corsHeaders: Record<string, string>, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(withStructuredLogging("manage-users", async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // Verify the caller is an admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonRes(corsHeaders, { error: 'Não autorizado' }, 401);
    }

    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } }
    });
    const { data: { user: caller }, error: callerError } = await callerClient.auth.getUser();
    if (callerError || !caller) {
      return jsonRes(corsHeaders, { error: 'Não autorizado' }, 401);
    }

    // Verificação de papel via SECURITY DEFINER (compat com hierarquia atual).
    const { data: isSupOrAbove, error: sopErr } = await castRpcResult<{
      data: boolean | null;
      error: { message: string } | null;
    }>(supabaseAdmin.rpc(
      'is_supervisor_or_above',
      { _user_id: caller.id }
    ));
    if (sopErr || !isSupOrAbove) {
      return jsonRes(corsHeaders, { error: 'Apenas supervisores podem gerenciar usuários' }, 403);
    }

    // EXT-AUD10-03: criar conta, trocar senha e conceder papel são ações
    // privilegiadas — exigem segundo fator na sessão quando o caller já tem
    // fator verificado. Antes desta checagem, um token de senha vazado criava
    // admin sem 2º fator.
    const token = bearerToken(authHeader);
    if (!token) {
      return jsonRes(corsHeaders, { error: 'Não autorizado' }, 401);
    }
    const mfa = await checkAal2(callerClient, token);
    if (!mfa.ok) {
      return jsonRes(
        corsHeaders,
        {
          error: 'mfa_required',
          message: 'Confirme o segundo fator (MFA) na sessão antes de gerenciar usuários.',
          reason: mfa.reason,
        },
        403,
      );
    }
    const mfaEnrollmentPending = !mfa.forced;
    if (mfaEnrollmentPending) {
      console.warn('[manage-users] caller sem segundo fator verificado; gate MFA inativo para ele', {
        user_id: caller.id,
      });
    }

    // `is_supervisor_or_above` e verdadeiro para dev, supervisor e os aliases legados,
    // entao ele sozinho nao separa supervisor de dev. Carrega o papel de quem chama para
    // que as acoes abaixo possam recusar alvo dev vindo de quem nao e dev.
    const { data: callerRoleRows, error: callerRoleErr } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', caller.id);
    if (callerRoleErr) {
      return jsonRes(corsHeaders, { error: callerRoleErr.message }, 500);
    }
    const callerIsDev = normalizeRole(callerRoleRows?.[0]?.role) === 'dev';

    const targetRoleOf = async (userId: string) => {
      const { data, error } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);
      return { role: normalizeRole(data?.[0]?.role), error };
    };

    // Auditoria best-effort, no mesmo formato do bloco de promote_role: uma falha de
    // escrita aqui nao deve derrubar a operacao que ja foi aplicada.
    const audit = async (
      action: string,
      resourceId: string | null,
      details: Record<string, unknown>,
    ) => {
      await supabaseAdmin.from('admin_audit_log').insert({
        user_id: caller.id,
        action,
        resource_type: 'auth.users',
        resource_id: resourceId,
        status: 'success',
        source: `manage-users.${action.replace(/^user\./, '')}`,
        details,
        ip_address:
          req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
          req.headers.get('x-real-ip') ??
          null,
        user_agent: req.headers.get('user-agent') ?? null,
      });
    };

    // Validate input with Zod
    const rawBody = await req.json();
    const parsed = PayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonRes(corsHeaders, { error: 'Dados inválidos', details: parsed.error.flatten().fieldErrors }, 400);
    }

    const payload = parsed.data;

    if (payload.action === 'create') {
      // Sem esta guarda um supervisor cria conta dev com a senha que quiser e assume o portal.
      if (payload.role === 'dev' && !callerIsDev) {
        return jsonRes(corsHeaders, { error: DEV_ONLY_ERROR }, 403);
      }

      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: payload.email,
        password: payload.password,
        email_confirm: true,
        user_metadata: { full_name: payload.full_name || '' },
      });

      if (createError) {
        return jsonRes(corsHeaders, { error: createError.message }, 400);
      }

      if (payload.role && payload.role !== 'vendedor' && newUser.user) {
        await supabaseAdmin
          .from('user_roles')
          .update({ role: payload.role })
          .eq('user_id', newUser.user.id);
      }

      await audit('user.create', newUser.user?.id ?? null, {
        email: payload.email,
        role_concedido: payload.role ?? 'vendedor',
      });

      return jsonRes(corsHeaders, { success: true, user_id: newUser.user?.id });
    }

    if (payload.action === 'update_email') {
      const target = await targetRoleOf(payload.user_id);
      if (target.error) {
        return jsonRes(corsHeaders, { error: target.error.message }, 500);
      }
      if (target.role === 'dev' && !callerIsDev) {
        return jsonRes(corsHeaders, { error: DEV_ONLY_ERROR }, 403);
      }

      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        payload.user_id,
        { email: payload.new_email }
      );

      if (updateError) {
        return jsonRes(corsHeaders, { error: updateError.message }, 400);
      }

      await supabaseAdmin.from('profiles').update({ email: payload.new_email }).eq('user_id', payload.user_id);
      await audit('user.update_email', payload.user_id, { new_email: payload.new_email });
      return jsonRes(corsHeaders, { success: true });
    }

    if (payload.action === 'update_password') {
      // Trocar a senha da conta dev e tomada de conta: barra antes de chamar o admin API.
      const target = await targetRoleOf(payload.user_id);
      if (target.error) {
        return jsonRes(corsHeaders, { error: target.error.message }, 500);
      }
      if (target.role === 'dev' && !callerIsDev) {
        return jsonRes(corsHeaders, { error: DEV_ONLY_ERROR }, 403);
      }

      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        payload.user_id,
        { password: payload.new_password }
      );

      if (updateError) {
        return jsonRes(corsHeaders, { error: updateError.message }, 400);
      }

      // details nunca carrega a senha.
      await audit('user.update_password', payload.user_id, { target_user_id: payload.user_id });
      return jsonRes(corsHeaders, { success: true });
    }

    if (payload.action === 'delete') {
      if (payload.user_id === caller.id) {
        return jsonRes(corsHeaders, { error: 'Não é possível excluir seu próprio usuário' }, 400);
      }

      const target = await targetRoleOf(payload.user_id);
      if (target.error) {
        return jsonRes(corsHeaders, { error: target.error.message }, 500);
      }
      if (target.role === 'dev' && !callerIsDev) {
        return jsonRes(corsHeaders, { error: DEV_ONLY_ERROR }, 403);
      }

      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(payload.user_id);

      if (deleteError) {
        return jsonRes(corsHeaders, { error: deleteError.message }, 400);
      }

      await audit('user.delete', payload.user_id, { target_role: target.role });
      return jsonRes(corsHeaders, { success: true });
    }

    if (payload.action === 'promote_role') {
      // Não pode alterar a si mesmo (evita rebaixamento acidental do único supervisor).
      if (payload.user_id === caller.id) {
        return jsonRes(corsHeaders, { error: 'Você não pode alterar seu próprio papel' }, 400);
      }

      // Step-up: revalida a senha do caller via signInWithPassword usando anon client isolado.
      if (!caller.email) {
        return jsonRes(corsHeaders, { error: 'Conta sem e-mail — step-up indisponível' }, 400);
      }
      const stepUpClient = createClient(supabaseUrl, anonKey);
      const { error: stepUpErr } = await stepUpClient.auth.signInWithPassword({
        email: caller.email,
        password: payload.caller_password,
      });
      if (stepUpErr) {
        return jsonRes(corsHeaders, { error: 'Senha incorreta' }, 401);
      }

      // Carrega papel atual do alvo para validar e auditar a transição.
      const { data: targetRows, error: targetErr } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', payload.user_id);
      if (targetErr) {
        return jsonRes(corsHeaders, { error: targetErr.message }, 500);
      }
      const previousRole = targetRows?.[0]?.role ?? 'vendedor';
      const normalizedPrev =
        previousRole === 'admin' || previousRole === 'manager' ? 'supervisor' : previousRole;
      if (normalizedPrev === 'dev') {
        return jsonRes(
          corsHeaders,
          { error: 'O papel Dev só pode ser alterado por outro Dev em fluxo dedicado' },
          403
        );
      }
      if (normalizedPrev === payload.new_role) {
        return jsonRes(corsHeaders, { error: 'Usuário já possui esse papel' }, 400);
      }

      // Aplica a mudança via service role (bypassa RLS de forma controlada).
      let upsertErr;
      if (targetRows && targetRows.length > 0) {
        ({ error: upsertErr } = await supabaseAdmin
          .from('user_roles')
          .update({ role: payload.new_role })
          .eq('user_id', payload.user_id));
      } else {
        ({ error: upsertErr } = await supabaseAdmin
          .from('user_roles')
          .insert({ user_id: payload.user_id, role: payload.new_role }));
      }
      if (upsertErr) {
        return jsonRes(corsHeaders, { error: upsertErr.message }, 500);
      }

      // Auditoria
      await supabaseAdmin.from('admin_audit_log').insert({
        user_id: caller.id,
        action: payload.new_role === 'supervisor' ? 'role.promote' : 'role.demote',
        resource_type: 'user_roles',
        resource_id: payload.user_id,
        status: 'success',
        source: 'manage-users.promote_role',
        details: {
          previous_role: previousRole,
          new_role: payload.new_role,
          reason: payload.reason,
        },
        ip_address:
          req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
          req.headers.get('x-real-ip') ??
          null,
        user_agent: req.headers.get('user-agent') ?? null,
      });

      return jsonRes(corsHeaders, {
        success: true,
        previous_role: previousRole,
        new_role: payload.new_role,
      });
    }

    if (payload.action === 'promote_dev' || payload.action === 'demote_dev') {
      const promovendo = payload.action === 'promote_dev';

      // O step-up só existe para quem já é dev: promover a dev é o ato de outro dev.
      if (!callerIsDev) {
        return jsonRes(corsHeaders, { error: DEV_ONLY_ERROR }, 403);
      }
      if (payload.user_id === caller.id) {
        return jsonRes(corsHeaders, { error: 'Você não pode alterar seu próprio papel' }, 400);
      }

      // Consome o token de step-up ANTES de tocar no papel. O consumo é de uso único
      // e revalida o alvo em `target_ref`, então um token pedido para a pessoa A não
      // promove a pessoa B.
      const { data: stepUpOk, error: stepUpErr } = await castRpcResult<{
        data: boolean | null;
        error: { message: string } | null;
      }>(callerClient.rpc('consume_step_up_token', {
        _token: payload.step_up_token,
        _expected_action: payload.action,
        _expected_target: payload.user_id,
      }));
      if (stepUpErr || !stepUpOk) {
        return jsonRes(
          corsHeaders,
          {
            error: 'step_up_invalid',
            message: 'Verificação dupla expirou ou é inválida. Refaça a confirmação.',
          },
          403,
        );
      }

      const alvo = await targetRoleOf(payload.user_id);
      if (alvo.error) {
        return jsonRes(corsHeaders, { error: alvo.error.message }, 500);
      }
      const anterior = alvo.role;
      const novo = promovendo ? 'dev' : 'supervisor';
      if (anterior === novo) {
        return jsonRes(
          corsHeaders,
          { error: promovendo ? 'Usuário já é Dev' : 'Usuário já é supervisor ou vendedor' },
          400,
        );
      }
      if (promovendo && anterior !== 'supervisor' && anterior !== 'vendedor') {
        return jsonRes(corsHeaders, { error: 'Papel de origem inesperado para promoção' }, 400);
      }

      // Rebaixar o último dev deixaria o portal sem ninguém capaz de promover
      // outro dev: a operação é recusada antes da escrita.
      if (!promovendo) {
        const { count, error: countErr } = await supabaseAdmin
          .from('user_roles')
          .select('user_id', { count: 'exact', head: true })
          .eq('role', 'dev');
        if (countErr) {
          return jsonRes(corsHeaders, { error: countErr.message }, 500);
        }
        if ((count ?? 0) <= 1) {
          return jsonRes(
            corsHeaders,
            { error: 'Este é o último Dev: promova outra pessoa antes de rebaixar esta conta' },
            409,
          );
        }
      }

      const existente = await supabaseAdmin
        .from('user_roles')
        .select('user_id')
        .eq('user_id', payload.user_id);
      if (existente.error) {
        return jsonRes(corsHeaders, { error: existente.error.message }, 500);
      }
      const { error: gravaErr } = existente.data && existente.data.length > 0
        ? await supabaseAdmin
          .from('user_roles')
          .update({ role: novo })
          .eq('user_id', payload.user_id)
        : await supabaseAdmin
          .from('user_roles')
          .insert({ user_id: payload.user_id, role: novo });
      if (gravaErr) {
        return jsonRes(corsHeaders, { error: gravaErr.message }, 500);
      }

      await audit(promovendo ? 'role.promote_dev' : 'role.demote_dev', payload.user_id, {
        previous_role: anterior,
        new_role: novo,
        reason: payload.reason,
        step_up: 'token_consumed',
      });

      return jsonRes(corsHeaders, { success: true, previous_role: anterior, new_role: novo });
    }

    return jsonRes(corsHeaders, { error: 'Ação inválida' }, 400);

  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Erro interno';
    return jsonRes(corsHeaders, { error: msg }, 500);
  }
}));
