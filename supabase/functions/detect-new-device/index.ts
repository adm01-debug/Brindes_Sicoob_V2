// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders, handleCorsPreflightIfNeeded } from '../_shared/cors.ts';
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { z } from "https://deno.land/x/zod@v3.23.8/mod.ts";
import { authorize } from '../_shared/authorize.ts';
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { renderTemplate } from '../send-transactional-email/templates.ts';
import { deliverTransactionalEmail } from '../send-transactional-email/deliver.ts';

const DeviceInfoSchema = z.object({
  fingerprint: z.string().min(1).max(256),
  userAgent: z.string().max(1024),
  browserName: z.string().max(100),
  osName: z.string().max(100),
  deviceType: z.string().max(50),
});

const BodySchema = z.object({
  userId: z.string().uuid(),
  deviceInfo: DeviceInfoSchema,
});

function jsonRes(corsHeaders: Record<string, string>, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(withStructuredLogging("detect-new-device", async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // PLC-38: endpoint publico com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "detect-new-device", publicEndpointBudgets.generic);
  if (limitado) return limitado;

  // Só o próprio usuário registra o dispositivo dele: o userId do corpo
  // precisa ser o do JWT, senão qualquer um gravaria em nome de terceiros.
  const auth = await authorize(req);
  if (!auth.ok) return auth.response;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const clientIP = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || 
                     req.headers.get("x-real-ip") || 
                     "unknown";

    const rawBody = await req.json();
    const parsed = BodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonRes(corsHeaders, { error: "Invalid input", details: parsed.error.flatten().fieldErrors }, 400);
    }

    const { userId, deviceInfo } = parsed.data;
    if (userId !== auth.user.id) {
      return jsonRes(corsHeaders, { error: "forbidden", message: "userId não corresponde ao usuário autenticado" }, 403);
    }

    // Check if device is already known
    const { data: existingDevice, error: fetchError } = await supabase
      .from("user_known_devices")
      .select("*")
      .eq("user_id", userId)
      .eq("device_fingerprint", deviceInfo.fingerprint)
      .maybeSingle();

    if (fetchError) throw fetchError;

    let isNewDevice = false;
    let isNewIP = false;
    let deviceId: string | null = null;

    if (existingDevice) {
      isNewIP = existingDevice.ip_address !== clientIP;
      deviceId = existingDevice.id;

      await supabase
        .from("user_known_devices")
        .update({
          last_seen_at: new Date().toISOString(),
          ip_address: clientIP,
          user_agent: deviceInfo.userAgent,
        })
        .eq("id", existingDevice.id);
    } else {
      isNewDevice = true;

      const { data: newDevice, error: insertError } = await supabase
        .from("user_known_devices")
        .insert({
          user_id: userId,
          device_fingerprint: deviceInfo.fingerprint,
          ip_address: clientIP,
          user_agent: deviceInfo.userAgent,
          browser_name: deviceInfo.browserName,
          os_name: deviceInfo.osName,
          device_type: deviceInfo.deviceType,
        })
        .select()
        .single();

      if (insertError) throw insertError;
      deviceId = newDevice.id;
    }

    // If new device or new IP, create notification
    if (isNewDevice || isNewIP) {
      const { data: notification } = await supabase
        .from("device_login_notifications")
        .insert({
          user_id: userId,
          device_id: deviceId,
          ip_address: clientIP,
          user_agent: deviceInfo.userAgent,
          email_sent: false,
        })
        .select("id")
        .maybeSingle();

      await supabase
        .from("workspace_notifications")
        .insert({
          user_id: userId,
          type: "security",
          category: "security",
          title: isNewDevice ? "Novo dispositivo detectado" : "Novo IP detectado",
          message: isNewDevice 
            ? `Login detectado de um novo dispositivo: ${deviceInfo.browserName} no ${deviceInfo.osName}`
            : `Login detectado de um novo endereço IP: ${clientIP}`,
          metadata: {
            device_fingerprint: deviceInfo.fingerprint,
            ip_address: clientIP,
            browser: deviceInfo.browserName,
            os: deviceInfo.osName,
            device_type: deviceInfo.deviceType,
          },
        });

      // O destinatário vem do JWT, nunca do corpo: o e-mail do alerta é o da
      // conta autenticada. Falha de envio não derruba o registro do dispositivo.
      const recipientEmail = auth.user.email ?? "";
      const template = renderTemplate("security_new_device", {
        recipientName: undefined,
        data: {
          device_label: `${deviceInfo.browserName} no ${deviceInfo.osName}`,
          ip_address: clientIP,
          detected_at: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
          action_url: `${(Deno.env.get("PUBLIC_APP_URL") ?? "").replace(/\/+$/, "")}/seguranca`,
        },
      });
      if (template && recipientEmail) {
        const delivery = await deliverTransactionalEmail({
          eventType: "security_new_device",
          recipientEmail,
          subject: template.subject,
          html: template.html,
        });
        if (delivery.accepted && notification?.id) {
          await supabase
            .from("device_login_notifications")
            .update({ email_sent: true })
            .eq("id", notification.id);
        }
        if (!delivery.accepted) {
          console.warn("security_new_device: e-mail não confirmado", delivery.errorCode);
        }
      }
    }

    return jsonRes(corsHeaders, {
      success: true,
      isNewDevice,
      isNewIP,
      deviceId,
      message: isNewDevice 
        ? "New device detected and registered" 
        : isNewIP 
          ? "Known device with new IP detected" 
          : "Known device",
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    return jsonRes(corsHeaders, { error: msg }, 500);
  }
}));
