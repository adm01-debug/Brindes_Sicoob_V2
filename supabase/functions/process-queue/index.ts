import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { deliverTransactionalEmail } from "../send-transactional-email/deliver.ts";
import {
  LOTE_MAXIMO,
  ORCAMENTO_MS,
  corpoEmail,
  ehCanalPush,
  reservadaValida,
  texto,
  type NotificacaoReservada,
  type ResultadoEntrega,
} from "./contract.ts";
import { enviarPush, type InscricaoPush } from "../_shared/web-push.ts";

/**
 * F-057#3: consome a fila de `public.scheduled_notifications`.
 *
 * Antes desta versao a funcao lia a tabela errada, agrupava por usuario e descartava o Map ?
 * a fila agendada por `send-notification` (status='scheduled') nunca era disparada. Tambem
 * repetia a limpeza que o job de cron `cleanup-old-notifications` ja faz direto na RPC.
 *
 * Reserva via `claim_scheduled_notification` (FOR UPDATE SKIP LOCKED + token de lease) e confirma
 * via `finish_scheduled_notification`. Sem as RPCs, duas invocacoes concorrentes entregariam a
 * mesma notificacao duas vezes.
 */

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Despachante de notificações. O nome antigo ("process-queue") sugeria que havia uma fila:
// não há. O que esta função faz é agrupar em lembretes por usuário as notificações in-app
// ainda não lidas de `workspace_notifications`, e disparar a limpeza de registros antigos.
// Responder `processed` com o número de usuários e `sem_fila: true` evita que a operação
// leia isso como "N itens processados de uma fila".

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {

async function entregarPush(
  supabase: any,
  notificacao: NotificacaoReservada,
): Promise<ResultadoEntrega> {
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!publicKey || !privateKey) {
    return { outcome: 'retry', errorCode: 'push_nao_configurado' };
  }
  if (!notificacao.user_id) {
    return { outcome: 'failed', errorCode: 'destinatario_ausente' };
  }

  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', notificacao.user_id)
    .eq('is_active', true);
  if (error) return { outcome: 'retry', errorCode: 'falha_consulta_inscricoes' };
  const inscricoes = (data ?? []) as InscricaoPush[];
  if (inscricoes.length === 0) {
    return { outcome: 'failed', errorCode: 'sem_dispositivo_inscrito' };
  }

  const config = {
    publicKey,
    privateKey,
    subject: Deno.env.get('VAPID_SUBJECT') ?? 'mailto:suporte@sicoob.com.br',
  };
  const expiradas: string[] = [];
  let enviados = 0;
  let ultimoMotivo = 'falha_desconhecida';

  for (const inscricao of inscricoes) {
    const resultado = await enviarPush(inscricao, {
      title: texto(notificacao.payload.title, 200),
      body: texto(notificacao.payload.message, 4000),
      url: texto(notificacao.payload.action_url, 2048) || '/',
      tag: notificacao.id,
    }, config);
    if (resultado.ok) {
      enviados += 1;
      continue;
    }
    ultimoMotivo = resultado.motivo;
    if (resultado.expirada && inscricao.id) expiradas.push(inscricao.id);
  }

  if (expiradas.length) {
    await supabase.from('push_subscriptions').update({ is_active: false }).in('id', expiradas);
  }

  return enviados > 0
    ? { outcome: 'sent', providerResponse: { enviados, total: inscricoes.length } }
    : { outcome: 'retry', errorCode: 'push_falhou', providerResponse: { motivo: ultimoMotivo } };
}

async function registrarLog(
  supabase: any,
  notificacao: NotificacaoReservada,
  resultado: ResultadoEntrega,
  duracaoMs: number,
) {
  // Falha ao gravar log nao pode desfazer uma entrega ja confirmada.
  await supabase.from('notification_logs').insert({
    user_id: notificacao.user_id,
    channel: notificacao.channel,
    provider_response: resultado.providerResponse ?? null,
    status: resultado.outcome === 'sent' ? 'success' : 'error',
    error_code: resultado.errorCode ?? null,
    execution_time_ms: duracaoMs,
  });
}

Deno.serve(async (req) => {
  const log = createStructuredLogger({ fn: 'process-queue', requestId: getOrCreateRequestId(req), req });
  log.info('request_start');
  if (req.method === 'OPTIONS') {
    // PLC-38: endpoint publico com teto por IP (check_rate_limit).
    const limitado = await guardPublicEndpoint(req, 'process-queue', publicEndpointBudgets.generic);
    if (limitado) return limitado;
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return log.respond(new Response(JSON.stringify({ error: 'metodo_nao_permitido' }), {
      status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }));
  }
  const denied = await requireInternalService(req);
  if (denied) return denied;

  const json = (data: unknown, status = 200) => log.respond(new Response(JSON.stringify(data), {
    status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  }));

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const inicio = Date.now();
    const resumo = { sent: 0, retry: 0, uncertain: 0, failed: 0 };

    for (let indice = 0; indice < LOTE_MAXIMO && Date.now() - inicio < ORCAMENTO_MS; indice++) {
      const reserva = await supabase.rpc('claim_scheduled_notification');
      if (reserva.error) {
        log.error('claim_falhou', { erro: reserva.error.message });
        // Codigo estavel no corpo: o detalhe fica so no log estruturado.
        return json({ error: 'erro_interno', motivo: 'fila_indisponivel' }, 503);
      }
      const bruto = Array.isArray(reserva.data) ? reserva.data[0] : undefined;
      if (!bruto) break;

      const notificacao = reservadaValida(bruto);
      if (!notificacao) {
        const invalida = bruto as Record<string, unknown>;
        await supabase.rpc('finish_scheduled_notification', {
          p_id: invalida.id ?? null,
          p_lease_token: invalida.lease_token ?? null,
          p_outcome: 'failed',
          p_error_code: 'contrato_invalido',
          p_provider_response: null,
        });
        resumo.failed++;
        continue;
      }

      const inicioEntrega = Date.now();
      const resultado = ehCanalPush(notificacao.channel)
        ? await entregarPush(supabase, notificacao)
        : await entregarEmail(notificacao);

      const confirmacao = await supabase.rpc('finish_scheduled_notification', {
        p_id: notificacao.id,
        p_lease_token: notificacao.lease_token,
        p_outcome: resultado.outcome,
        p_error_code: resultado.errorCode ?? null,
        p_provider_response: resultado.providerResponse ?? null,
      });
      if (confirmacao.error || confirmacao.data !== true) {
        // O lease venceu durante a entrega: nao sabemos o estado real, entao nao reportamos sucesso.
        log.error('confirmacao_indisponivel', { notificacao_id: notificacao.id });
        return json({ error: 'confirmacao_de_entrega_indisponivel', ...resumo }, 503);
      }

      resumo[resultado.outcome]++;
      await registrarLog(supabase, notificacao, resultado, Date.now() - inicioEntrega);
    }

    // 2. Count unprocessed notifications per user for digest
    const { data: unreadNotifs, error: fetchError } = await supabase
      .from('workspace_notifications')
      .select('user_id, id, title, message, type, category, created_at')
      .eq('is_read', false)
      .order('created_at', { ascending: false })
      .limit(500);

    if (fetchError) throw fetchError;

    if (!unreadNotifs || unreadNotifs.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          sem_fila: true,
          usuarios_com_nao_lidas: 0,
          total_nao_lidas: 0,
          limpeza_ok: !cleanupError,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Group by user
    const byUser = new Map<string, typeof unreadNotifs>();
    for (const notif of unreadNotifs) {
      const existing = byUser.get(notif.user_id) || [];
      existing.push(notif);
      byUser.set(notif.user_id, existing);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        sem_fila: true,
        usuarios_com_nao_lidas: byUser.size,
        total_nao_lidas: unreadNotifs.length,
        limpeza_ok: !cleanupError,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Queue processing error:', error);
    return new Response(
      JSON.stringify({ error: 'erro_interno' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
