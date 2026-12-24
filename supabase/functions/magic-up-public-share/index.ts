// Edge function: magic-up-public-share
// Visualização pública de uma imagem do Magic Up via share_token.
// - Sem JWT (rota pública), service_role no servidor.
// - Valida token + expiração + status.
// - Ações: view (leitura), react (reações anônimas), comment (comentário público).
// - Rate limit por IP via bot_detection_log; IP nunca é armazenado cru.

import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { z } from "npm:zod@3.23.8";
import { withStructuredLogging } from "../_shared/structured-logger.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-request-id, traceparent",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const REACTIONS = ["👍", "❤️", "🔥", "💡"] as const;
const RATE_LIMIT_WRITES_PER_MIN = 10;

const BodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("view"),
    token: z.string().min(16).max(128),
    anon_id: z.string().min(8).max(64).optional(),
  }),
  z.object({
    action: z.literal("react"),
    token: z.string().min(16).max(128),
    emoji: z.enum(REACTIONS),
    anon_id: z.string().min(8).max(64),
  }),
  z.object({
    action: z.literal("comment"),
    token: z.string().min(16).max(128),
    comment: z.string().trim().min(2).max(500),
    author_name: z.string().trim().max(80).optional(),
    anon_id: z.string().min(8).max(64),
  }),
]);

type Body = z.infer<typeof BodySchema>;

interface ShareRow {
  id: string;
  generation_id: string | null;
  allow_download: boolean;
  allow_comments: boolean;
  expires_at: string | null;
  status: string;
}

interface GenerationRow {
  id: string;
  user_id: string;
  generated_image_url: string;
  product_name: string;
  scene_title: string | null;
  client_name: string | null;
  aspect_ratio: string | null;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

async function hashVisitor(ip: string, anonId: string): Promise<string> {
  const data = new TextEncoder().encode(`${ip}::${anonId}::magicup-share-salt`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim()
    || req.headers.get("cf-connecting-ip")
    || "unknown";
}

async function exceedsRateLimit(supabase: SupabaseClient, ip: string): Promise<boolean> {
  const oneMinAgo = new Date(Date.now() - 60_000).toISOString();
  const { count } = await supabase
    .from("bot_detection_log")
    .select("id", { count: "exact", head: true })
    .eq("ip_address", ip)
    .eq("endpoint", "magic-up-public-share")
    .gte("created_at", oneMinAgo);
  return (count ?? 0) >= RATE_LIMIT_WRITES_PER_MIN;
}

async function logAttempt(supabase: SupabaseClient, ip: string, body: Body, userAgent: string | null): Promise<void> {
  await supabase.from("bot_detection_log").insert({
    ip_address: ip,
    endpoint: "magic-up-public-share",
    detection_reason: "public_share_write",
    blocked: false,
    user_agent: userAgent,
    metadata: { action: body.action, token_prefix: body.token.slice(0, 8) },
  });
}

// Tipo do cliente real: `ReturnType<typeof createClient>` puro escolheria a
// sobrecarga sem argumentos e devolveria schema `never`, reprovando todo
// `.from(...)` no `deno check`.
type SupabaseClient = ReturnType<typeof createClient<any, "public", any>>;

async function loadShare(supabase: SupabaseClient, token: string): Promise<{ share: ShareRow; generation: GenerationRow } | null> {
  const { data: share } = await supabase
    .from("magic_up_public_shares")
    .select("id, generation_id, allow_download, allow_comments, expires_at, status")
    .eq("share_token", token)
    .maybeSingle<ShareRow>();
  if (!share || share.status !== "active" || !share.generation_id) return null;
  if (share.expires_at && new Date(share.expires_at).getTime() < Date.now()) return null;
  const { data: generation } = await supabase
    .from("magic_up_generations")
    .select("id, user_id, generated_image_url, product_name, scene_title, client_name, aspect_ratio")
    .eq("id", share.generation_id)
    .maybeSingle<GenerationRow>();
  if (!generation) return null;
  return { share, generation };
}

async function handleView(supabase: SupabaseClient, target: { share: ShareRow; generation: GenerationRow }) {
  const { generation } = target;
  const [reactionsRes, commentsRes] = await Promise.all([
    supabase.from("magic_up_reactions").select("reaction_type").eq("generation_id", generation.id),
    target.share.allow_comments
      ? supabase
        .from("magic_up_comments")
        .select("id, author_name, comment, created_at")
        .eq("generation_id", generation.id)
        .eq("is_public", true)
        .order("created_at", { ascending: true })
        .limit(100)
      : Promise.resolve({ data: [] as { id: string; author_name: string; comment: string; created_at: string }[] }),
  ]);

  const counts: Record<string, number> = {};
  for (const row of (reactionsRes.data ?? []) as { reaction_type: string }[]) {
    if (!(REACTIONS as readonly string[]).includes(row.reaction_type)) continue;
    counts[row.reaction_type] = (counts[row.reaction_type] ?? 0) + 1;
  }

  return json({
    share: {
      allow_download: target.share.allow_download,
      allow_comments: target.share.allow_comments,
      expires_at: target.share.expires_at,
    },
    generation: {
      image_url: generation.generated_image_url,
      product_name: generation.product_name,
      scene_title: generation.scene_title,
      client_name: generation.client_name,
      aspect_ratio: generation.aspect_ratio,
    },
    reactions: counts,
    comments: commentsRes.data ?? [],
  });
}

async function handleReact(
  supabase: SupabaseClient,
  target: { share: ShareRow; generation: GenerationRow },
  body: Extract<Body, { action: "react" }>,
  ipHash: string,
  userAgent: string | null,
) {
  if (!target.share.allow_comments && !target.share.allow_download) return json({ error: "Compartilhamento desativado" }, 403);
  const { data: existing } = await supabase
    .from("magic_up_reactions")
    .select("id")
    .eq("generation_id", target.generation.id)
    .eq("reaction_type", body.emoji)
    .eq("ip_hash", ipHash)
    .maybeSingle<{ id: string }>();

  if (existing) {
    await supabase.from("magic_up_reactions").delete().eq("id", existing.id);
    return json({ reacted: false, emoji: body.emoji });
  }

  const { error } = await supabase.from("magic_up_reactions").insert({
    generation_id: target.generation.id,
    user_id: target.generation.user_id,
    reaction_type: body.emoji,
    ip_hash: ipHash,
    user_agent: userAgent,
  });
  if (error) return json({ error: "Não foi possível registrar a reação" }, 500);
  return json({ reacted: true, emoji: body.emoji });
}

async function handleComment(
  supabase: SupabaseClient,
  target: { share: ShareRow; generation: GenerationRow },
  body: Extract<Body, { action: "comment" }>,
) {
  if (!target.share.allow_comments) return json({ error: "Comentários desativados neste compartilhamento" }, 403);
  const author = (body.author_name?.trim() || "Visitante").slice(0, 80);
  const { data, error } = await supabase
    .from("magic_up_comments")
    .insert({
      generation_id: target.generation.id,
      user_id: target.generation.user_id,
      author_name: author,
      comment: body.comment,
      is_public: true,
    })
    .select("id, author_name, comment, created_at")
    .single();
  if (error) return json({ error: "Não foi possível publicar o comentário" }, 500);
  return json({ comment: data }, 201);
}

Deno.serve(withStructuredLogging("magic-up-public-share", async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) return json({ error: "Validation failed", details: parsed.error.flatten() }, 400);
  const body = parsed.data;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const ip = clientIp(req);
  const userAgent = req.headers.get("user-agent")?.slice(0, 200) ?? null;

  if (body.action !== "view") {
    if (await exceedsRateLimit(supabase, ip)) {
      await supabase.from("bot_detection_log").insert({
        ip_address: ip,
        endpoint: "magic-up-public-share",
        detection_reason: "rate_limit_exceeded",
        blocked: true,
        user_agent: userAgent,
        metadata: { action: body.action },
      });
      return json({ error: "Rate limit exceeded" }, 429);
    }
    await logAttempt(supabase, ip, body, userAgent);
  }

  const target = await loadShare(supabase, body.token);
  if (!target) return json({ error: "Link inválido ou expirado" }, 404);

  if (body.action === "view") return handleView(supabase, target);
  const ipHash = await hashVisitor(ip, body.anon_id);
  if (body.action === "react") return handleReact(supabase, target, body, ipHash, userAgent);
  return handleComment(supabase, target, body);
}));
