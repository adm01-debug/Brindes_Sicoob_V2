/**
 * magicUpPublicShareService — cliente da edge `magic-up-public-share`.
 * Página pública (sem sessão): leitura, reação e comentário por share_token.
 */
import { getSupabaseFunctionUrl, supabasePublishableKey } from "@/integrations/supabase/client";
export const MAGIC_UP_PUBLIC_REACTIONS = ["👍", "❤️", "🔥", "💡"] as const;
export type MagicUpReactionEmoji = (typeof MAGIC_UP_PUBLIC_REACTIONS)[number];

const EDGE_PATH = "magic-up-public-share";

export interface PublicShareView {
  allowDownload: boolean;
  allowComments: boolean;
  expiresAt: string | null;
  imageUrl: string;
  productName: string;
  sceneTitle: string | null;
  clientName: string | null;
  aspectRatio: string | null;
  reactions: Record<string, number>;
  comments: PublicShareComment[];
}

export interface PublicShareComment {
  id: string;
  author_name: string;
  comment: string;
  created_at: string;
}

const ANON_KEY = "magicup-anon-id";

export function getMagicUpAnonId(): string {
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, "");
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    return `anon${Math.random().toString(36).slice(2, 14)}`;
  }
}

function edgeUrl(): string {
  return getSupabaseFunctionUrl(EDGE_PATH);
}

function edgeHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    apikey: supabasePublishableKey,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function normalizeReactionCounts(value: unknown): Record<string, number> {
  const source = asRecord(value);
  const counts: Record<string, number> = {};
  for (const emoji of MAGIC_UP_PUBLIC_REACTIONS) {
    const raw = source[emoji];
    const parsed = typeof raw === "number" ? raw : Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) counts[emoji] = Math.trunc(parsed);
  }
  return counts;
}

export function normalizeComments(value: unknown): PublicShareComment[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const row = asRecord(item);
    if (typeof row.id !== "string" || typeof row.comment !== "string") return [];
    return [{
      id: row.id,
      author_name: typeof row.author_name === "string" && row.author_name.trim() ? row.author_name.trim() : "Visitante",
      comment: row.comment,
      created_at: typeof row.created_at === "string" ? row.created_at : new Date(0).toISOString(),
    }];
  });
}

function textoOu(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function normalizePublicShareView(value: unknown): PublicShareView | null {
  const root = asRecord(value);
  const share = asRecord(root.share);
  const generation = asRecord(root.generation);
  if (typeof generation.image_url !== "string" || !generation.image_url) return null;
  return {
    allowDownload: share.allow_download === true,
    allowComments: share.allow_comments === true,
    expiresAt: typeof share.expires_at === "string" ? share.expires_at : null,
    imageUrl: generation.image_url,
    productName: textoOu(generation.product_name) ?? "Imagem Magic Up",
    sceneTitle: typeof generation.scene_title === "string" ? generation.scene_title : null,
    clientName: typeof generation.client_name === "string" ? generation.client_name : null,
    aspectRatio: typeof generation.aspect_ratio === "string" ? generation.aspect_ratio : null,
    reactions: normalizeReactionCounts(root.reactions),
    comments: normalizeComments(root.comments),
  };
}

async function post(body: Record<string, unknown>): Promise<Response> {
  return fetch(edgeUrl(), { method: "POST", headers: edgeHeaders(), body: JSON.stringify(body) });
}

async function readError(res: Response): Promise<string> {
  const payload = await res.json().catch(() => ({}));
  const message = asRecord(payload).error;
  return typeof message === "string" ? message : `Falha ao carregar o link (HTTP ${res.status})`;
}

export async function viewMagicUpPublicShare(token: string, anonId: string): Promise<PublicShareView> {
  const res = await post({ action: "view", token, anon_id: anonId });
  if (!res.ok) throw new Error(await readError(res));
  const parsed = normalizePublicShareView(await res.json().catch(() => null));
  if (!parsed) throw new Error("Este link não devolveu uma imagem válida");
  return parsed;
}

export async function reactMagicUpPublicShare(input: {
  token: string;
  emoji: MagicUpReactionEmoji;
  anonId: string;
}): Promise<{ reacted: boolean; emoji: string }> {
  const res = await post({ action: "react", token: input.token, emoji: input.emoji, anon_id: input.anonId });
  if (!res.ok) throw new Error(await readError(res));
  const payload = asRecord(await res.json().catch(() => ({})));
  return { reacted: payload.reacted === true, emoji: input.emoji };
}

export async function commentMagicUpPublicShare(input: {
  token: string;
  comment: string;
  authorName?: string;
  anonId: string;
}): Promise<PublicShareComment | null> {
  const res = await post({
    action: "comment",
    token: input.token,
    comment: input.comment,
    author_name: input.authorName,
    anon_id: input.anonId,
  });
  if (!res.ok) throw new Error(await readError(res));
  const normalized = normalizeComments([asRecord(await res.json().catch(() => ({}))).comment]);
  return normalized[0] ?? null;
}
