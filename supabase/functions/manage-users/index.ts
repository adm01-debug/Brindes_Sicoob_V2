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

const PayloadSchema = z.discriminatedUnion('action', [
  CreateSchema,
  UpdateEmailSchema,
  UpdatePasswordSchema,
  DeleteSchema,
  PromoteRoleSchema,
]);

/**
 * admin e manager sao aliases legados de supervisor (ver comentario de roleSchema).
 * Sem papel gravado, o padrao do banco e vendedor.
 */
function normalizeRole(role: string | null | undefined): string {
  if (!role) return 'vendedor';
  return role === 'admin' || role === 'manager' ? 'supervisor' : role;
}

const DEV_ONLY_ERROR = 'O papel Dev só pode ser alterado por outro Dev em fluxo dedicado';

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

    // DB-31: promocao e rebaixamento do papel Dev so passam por aqui, com o token
    // consumido do `step-up-verify` (senha + OTP por e-mail). O UPDATE direto em
    // `user_roles` fica bloqueado pelo trigger para este papel.
    if (payload.action === 'promote_dev' || payload.action === 'demote_dev') {
      if (!callerIsDev) {
        return jsonRes(corsHeaders, { error: DEV_ONLY_ERROR }, 403);
      }
      if (payload.user_id === caller.id) {
        return jsonRes(corsHeaders, { error: 'Voc? n?o pode alterar seu pr?prio papel' }, 400);
      }
      const stepUpToken = typeof payload.step_up_token === 'string' ? payload.step_up_token : '';
      const reason = typeof payload.reason === 'string' ? payload.reason.trim() : '';
      if (!stepUpToken) {
        return jsonRes(corsHeaders, { error: 'step_up_required', message: 'Confirma??o dupla obrigat?ria' }, 403);
      }
      if (reason.length < 8) {
        return jsonRes(corsHeaders, { error: 'motivo_obrigatorio', message: 'Descreva o motivo da mudan?a (8+ caracteres)' }, 400);
      }

      const { data: tokenOk, error: tokenErr } = await castRpcResult<{
        data: boolean | null;
        error: { message: string } | null;
      }>(callerClient.rpc('consume_step_up_token', {
        _token: stepUpToken,
        _expected_action: payload.action,
        _expected_target: payload.user_id,
      }));
      if (tokenErr) {
        return jsonRes(corsHeaders, { error: tokenErr.message }, 500);
      }
      if (tokenOk !== true) {
        return jsonRes(corsHeaders, { error: 'step_up_invalid', message: 'Verifica??o dupla expirou' }, 403);
      }

      const { role: previousRole, error: targetErr } = await targetRoleOf(payload.user_id);
      if (targetErr) {
        return jsonRes(corsHeaders, { error: targetErr.message }, 500);
      }
      const newRole = payload.action === 'promote_dev' ? 'dev' : 'supervisor';
      if (previousRole === newRole) {
        return jsonRes(corsHeaders, { error: 'Usu?rio j? possui esse papel' }, 400);
      }

      const { error: roleErr } = await supabaseAdmin
        .from('user_roles')
        .upsert({ user_id: payload.user_id, role: newRole }, { onConflict: 'user_id' });
      if (roleErr) {
        return jsonRes(corsHeaders, { error: roleErr.message }, 400);
      }

      await audit(payload.action, payload.user_id, {
        reason,
        from: previousRole,
        to: newRole,
      });
      return jsonRes(corsHeaders, { success: true, role: newRole });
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

    return jsonRes(corsHeaders, { error: 'Ação inválida' }, 400);

  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Erro interno';
    return jsonRes(corsHeaders, { error: msg }, 500);
  }
}));
