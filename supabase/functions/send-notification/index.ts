// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { z } from "npm:zod@3.23.8";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { enviarPush, type InscricaoPush } from "../_shared/web-push.ts";
import {
  encontrarLinhaJaGravada,
  inicioDaJanela,
  metadataComEcoDoPush,
} from "../_shared/notification-loop-guard.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { canalAtivo } from "../_shared/notification-channel-catalog.ts";
import { enviarEmailNotificacoes } from "../dispatch-notification-queue/notification-email.ts";

const NotificationSchema = z.object({
  user_id: z.string().uuid(),
  title: z.string().min(1).max(500),
  message: z.string().min(1).max(5000),
  type: z.string().max(50).optional().default('info'),
  category: z.string().max(50).optional().default('system'),
  action_url: z.string().max(2000).optional().nullable(),
  metadata: z.record(z.unknown()).optional().nullable(),
  scheduled_for: z.string().optional().nullable(), // ISO String
});

function jsonRes(corsHeaders: Record<string, string>, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(withStructuredLogging("send-notification", async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {

  // PLC-38: endpoint publico com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "send-notification", publicEndpointBudgets.generic);
  if (limitado) return limitado;
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonRes(corsHeaders, { error: 'Method not allowed' }, 405);
  }

  const denied = await requireInternalService(req);
  if (denied) return denied;

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const rawBody = await req.json();
    const parsed = NotificationSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonRes(corsHeaders, { error: 'Invalid payload', details: parsed.error.flatten().fieldErrors }, 400);
    }

    const payload = parsed.data;

    // 1. Verificar Preferências do Usuário (Canais, DND, Digest)
    const { data: prefs } = await supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', payload.user_id)
      .maybeSingle();

    if (!prefs) {
      // Default behavior se não houver preferências
      return await sendImmediate(supabase, payload, corsHeaders);
    }

    // 2. Respeitar DND (Não Perturbe)
    if (prefs.dnd_enabled) {
      // Hora de Brasilia: o runtime roda em UTC, e `getHours()` aqui deslocava
      // a janela de silencio em 3 horas.
      const now = new Date();
      const horaLocal = new Intl.DateTimeFormat("en-GB", {
        timeZone: "America/Sao_Paulo",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(now);
      const lerParte = (tipo: string) => Number(horaLocal.find((p) => p.type === tipo)?.value ?? 0);
      const currentTime = lerParte("hour") * 100 + lerParte("minute");
      const [startH, startM] = (prefs.dnd_start || '22:00').split(':').map(Number);
      const [endH, endM] = (prefs.dnd_end || '08:00').split(':').map(Number);
      const startTime = startH * 100 + startM;
      const endTime = endH * 100 + endM;

      let isDnd = false;
      if (startTime > endTime) { // Over midnight
        isDnd = currentTime >= startTime || currentTime <= endTime;
      } else {
        isDnd = currentTime >= startTime && currentTime <= endTime;
      }

      if (isDnd) {
        // Se estiver em DND, agendar para o fim do DND
        const minutosAteOFim =
          (((endH * 60 + endM) - (lerParte("hour") * 60 + lerParte("minute"))) + 1440) % 1440;
        const scheduledTime = new Date(now.getTime() + minutosAteOFim * 60 * 1000);
        scheduledTime.setSeconds(0, 0);
        
        return await scheduleNotification(supabase, payload, scheduledTime.toISOString(), corsHeaders);
      }
    }

    // 3. Respeitar Digest
    if (prefs.digest_enabled) {
      return await addToDigest(supabase, payload, prefs.digest_frequency || 'daily', corsHeaders);
    }

    // 4. Se houver agendamento manual explícito
    if (payload.scheduled_for) {
      return await scheduleNotification(supabase, payload, payload.scheduled_for, corsHeaders);
    }

    // 5. Envio imediato padrão
    return await sendImmediate(supabase, payload, corsHeaders);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return jsonRes(corsHeaders, { error: errorMessage }, 500);
  }
}));

/**
 * ADM-27: entrega por e-mail do caminho imediato. Antes esta função só cobria
 * push, então o toggle "e-mail" do usuário não tinha efeito fora de DND/resumo.
 * Falha de e-mail nunca derruba o push: o resultado vai para `notification_logs`.
 */
async function enviarEmailImediato(
  supabase: any,
  payload: any,
  notificationId: string,
): Promise<{ status: string; motivo?: string }> {
  const { data: prefs } = await supabase
    .from('notification_preferences')
    .select('email_enabled')
    .eq('user_id', payload.user_id)
    .maybeSingle();

  if (prefs?.email_enabled === false) return { status: 'skipped', motivo: 'email desabilitado' };
  if (!(await canalAtivo('email'))) return { status: 'skipped', motivo: 'canal_desativado' };

  // PLA-T047: desligado nao recebe aviso por e-mail (mesma regra do despachante).
  const { data: perfil } = await supabase
    .from('profiles')
    .select('is_active, deleted_at')
    .or(`user_id.eq.${payload.user_id},id.eq.${payload.user_id}`)
    .maybeSingle();
  if (perfil && (perfil.is_active !== true || perfil.deleted_at)) {
    return { status: 'skipped', motivo: 'destinatario_inativo' };
  }

  const { data: usuario, error: erroUsuario } = await supabase.auth.admin.getUserById(payload.user_id);
  const destino = usuario?.user?.email ?? undefined;
  if (erroUsuario || !destino) return { status: 'skipped', motivo: 'usuario sem e-mail' };

  try {
    return await enviarEmailNotificacoes(
      Deno.env.get('RESEND_API_KEY'),
      destino,
      payload.title,
      [{ id: notificationId, title: payload.title, message: payload.message, action_url: payload.action_url ?? null }],
      `imediato-${notificationId}`,
    );
  } catch (error) {
    return { status: 'error', motivo: error instanceof Error ? error.message : 'falha no envio' };
  }
}

async function sendImmediate(supabase: any, payload: any, corsHeaders: any) {
  // TRAVA DE LAÇO. Esta edge é chamada SÓ por `enqueue_notification_push()`,
  // que roda num trigger `AFTER INSERT` de `workspace_notifications` — ou seja,
  // quando ela executa, a linha JÁ EXISTE. Gravar outra fechava o ciclo
  // trigger → push → INSERT → trigger, que em produção escreveu 52.061 linhas
  // em 01/12 e seguia a 88 por minuto. Detalhe em
  // `_shared/notification-loop-guard.ts`.
  const { data: candidatas } = await supabase
    .from('workspace_notifications')
    .select('id, title, message, type, category')
    .eq('user_id', payload.user_id)
    .gte('created_at', inicioDaJanela(new Date()))
    .order('created_at', { ascending: false })
    .limit(20);

  const idExistente = encontrarLinhaJaGravada(payload, candidatas ?? []);
  let notification: { id: string };
  let reaproveitada = false;

  if (idExistente) {
    notification = { id: idExistente };
    reaproveitada = true;
  } else {
    const { data: criada, error } = await supabase
      .from('workspace_notifications')
      .insert({
        user_id: payload.user_id,
        title: payload.title,
        message: payload.message,
        type: payload.type,
        category: payload.category,
        action_url: payload.action_url || null,
        metadata: metadataComEcoDoPush(payload.metadata),
        is_read: false,
      })
      .select()
      .single();

    if (error) throw error;
    notification = criada;
  }

  // O canal 'push' so pode ser registrado como sucesso se a entrega foi
  // tentada de fato — antes este log dizia 'success' sem enviar nada.
  const entrega = await enviarParaDispositivos(supabase, payload, notification.id);

  // ADM-27: notificação imediata só saía por push — quem desligava o push (ou
  // não tinha dispositivo inscrito) nunca recebia nada, mesmo com o e-mail
  // ligado. O e-mail agora é entregue respeitando `email_enabled` e o canal
  // global do catálogo, com idempotência derivada do id do sino.
  const emailImediato = await enviarEmailImediato(supabase, payload, notification.id);

  await supabase.from('notification_logs').insert({
    user_id: payload.user_id,
    channel: 'push',
    status: entrega.status,
    error_code: entrega.motivo ?? null,
    provider_response: {
      enviados: entrega.enviados,
      removidos: entrega.removidos,
      motivo: entrega.motivo ?? null,
      email: emailImediato,
    },
    execution_time_ms: entrega.duracaoMs,
  });

  return jsonRes(corsHeaders, {
    success: true,
    notification_id: notification.id,
    // `true` significa que a linha já existia e a trava de laço a reaproveitou
    // em vez de gravar outra. Fica na resposta de propósito: é por aqui que se
    // confirma, no log de `net._http_response`, que o ciclo está quebrado.
    linha_reaproveitada: reaproveitada,
    push: {
      status: entrega.status,
      enviados: entrega.enviados,
      removidos: entrega.removidos,
      motivo: entrega.motivo ?? null,
    },
  });
}

/**
 * Envia a Web Push para todos os dispositivos inscritos do usuario.
 *
 * Sem `VAPID_PRIVATE_KEY`/`VAPID_PUBLIC_KEY` nada e enviado e o motivo fica
 * explicito no log — a notificacao continua existindo em
 * `workspace_notifications`, entao a UI nunca perde o alerta.
 */
async function enviarParaDispositivos(supabase: any, payload: any, notificationId: string) {
  const inicio = Date.now();
  const duracao = () => Date.now() - inicio;

  // Kill switch global do canal push (notification_channels); a linha em
  // workspace_notifications já existe e o sino segue funcionando.
  if (!(await canalAtivo(supabase, 'push'))) {
    return { status: 'skipped', enviados: 0, removidos: 0, motivo: 'canal_desativado', duracaoMs: duracao() };
  }

  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
  if (!publicKey || !privateKey) {
    return { status: 'skipped', enviados: 0, removidos: 0, motivo: 'VAPID nao configurado', duracaoMs: duracao() };
  }

  const { data: inscricoes, error: erroInscricoes } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', payload.user_id)
    .eq('is_active', true);

  if (erroInscricoes) {
    // Detalhe interno do banco fica so no log; o retorno traz apenas o codigo.
    console.error('[send-notification] falha ao listar push_subscriptions', erroInscricoes.message);
    return { status: 'failed', enviados: 0, removidos: 0, motivo: 'falha_consulta_inscricoes', duracaoMs: duracao() };
  }
  if (!inscricoes?.length) {
    return { status: 'skipped', enviados: 0, removidos: 0, motivo: 'sem dispositivo inscrito', duracaoMs: duracao() };
  }

  const config = {
    publicKey,
    privateKey,
    subject: Deno.env.get('VAPID_SUBJECT') ?? 'mailto:suporte@sicoob.com.br',
  };

  let enviados = 0;
  const expirados: string[] = [];
  let ultimoMotivo: string | null = null;

  await Promise.all(
    (inscricoes as InscricaoPush[]).map(async (inscricao) => {
      const resultado = await enviarPush(inscricao, {
        title: payload.title,
        body: payload.message,
        url: payload.action_url ?? '/',
        tag: notificationId,
      }, config);

      if (resultado.ok) {
        enviados += 1;
        return;
      }
      ultimoMotivo = resultado.motivo;
      if (resultado.expirada && inscricao.id) expirados.push(inscricao.id);
    }),
  );

  if (expirados.length) {
    await supabase
      .from('push_subscriptions')
      .update({ is_active: false })
      .in('id', expirados);
  }

  const status = enviados > 0 ? 'success' : 'failed';
  return {
    status,
    enviados,
    removidos: expirados.length,
    motivo: enviados > 0 ? null : ultimoMotivo,
    duracaoMs: duracao(),
  };
}

async function scheduleNotification(supabase: any, payload: any, scheduledFor: string, corsHeaders: any) {
  const { error } = await supabase
    .from('scheduled_notifications')
    .insert({
      user_id: payload.user_id,
      channel: 'omnichannel',
      payload: payload,
      scheduled_for: scheduledFor,
      status: 'scheduled'
    });

  if (error) throw error;
  return jsonRes(corsHeaders, { success: true, status: 'scheduled', scheduled_for: scheduledFor });
}

async function addToDigest(supabase: any, payload: any, frequency: string, corsHeaders: any) {
  // Buscar digest pendente ou criar um novo
  // Sempre as 8 da manha de Brasilia (o runtime roda em UTC).
  const agora = new Date();
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(agora);
  const ler = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  const minutosAteOito = (8 * 60 - (ler("hour") * 60 + ler("minute")) + 1440) % 1440;
  const scheduledTime = new Date(agora.getTime() + minutosAteOito * 60 * 1000);
  scheduledTime.setSeconds(0, 0);
  // Ao meio-dia local o proximo resumo e amanha; sem o `|| 1440` um pedido
  // feito 08:00 em ponto acertava hoje (no passado) e virava amanha por engano,
  // mas um feito 08:01 ia para hoje.
  if (minutosAteOito === 0) scheduledTime.setDate(scheduledTime.getDate() + 1);

  const { data: existingDigest } = await supabase
    .from('notification_digests')
    .select('*')
    .eq('user_id', payload.user_id)
    .eq('status', 'pending')
    .maybeSingle();

  if (existingDigest) {
    const newContent = [...(existingDigest.content_data || []), payload];
    await supabase
      .from('notification_digests')
      .update({ content_data: newContent })
      .eq('id', existingDigest.id);
  } else {
    await supabase
      .from('notification_digests')
      .insert({
        user_id: payload.user_id,
        subject: `Seu resumo ${frequency === 'daily' ? 'diário' : 'semanal'}`,
        content_data: [payload],
        scheduled_for: scheduledTime.toISOString(),
        status: 'pending'
      });
  }

  return jsonRes(corsHeaders, { success: true, status: 'digested' });
}
