/**
 * magicUpCollaborationService — compartilhamento público de uma geração Magic Up.
 * Comentários e reações do dono vivem em useMagicUpFeedback; aqui fica só o link público.
 */
import { supabase } from "@/integrations/supabase/client";

export interface MagicUpPublicShare {
  id: string;
  generation_id: string | null;
  share_token: string;
  allow_download: boolean;
  allow_comments: boolean;
  expires_at: string | null;
  status: string;
  created_at: string;
}

const SHARE_COLUMNS = "id, generation_id, share_token, allow_download, allow_comments, expires_at, status, created_at";

export function shareExpiry(expiresInDays: number | null): string | null {
  if (!expiresInDays || expiresInDays <= 0) return null;
  return new Date(Date.now() + expiresInDays * 86_400_000).toISOString();
}

export async function listActiveShares(generationId: string): Promise<MagicUpPublicShare[]> {
  const { data, error } = await supabase
    .from("magic_up_public_shares")
    .select(SHARE_COLUMNS)
    .eq("generation_id", generationId)
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as MagicUpPublicShare[]).filter(
    (share) => !share.expires_at || new Date(share.expires_at).getTime() > Date.now(),
  );
}

export async function createPublicShare(input: {
  generationId: string;
  userId: string;
  allowDownload: boolean;
  allowComments: boolean;
  expiresInDays: number | null;
}): Promise<MagicUpPublicShare> {
  const { data, error } = await supabase
    .from("magic_up_public_shares")
    .insert({
      generation_id: input.generationId,
      user_id: input.userId,
      allow_download: input.allowDownload,
      allow_comments: input.allowComments,
      expires_at: shareExpiry(input.expiresInDays),
      status: "active",
    })
    .select(SHARE_COLUMNS)
    .single<MagicUpPublicShare>();
  if (error) throw error;
  return data;
}

export async function revokePublicShare(id: string): Promise<void> {
  const { error } = await supabase
    .from("magic_up_public_shares")
    .update({ status: "revoked", updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export function publicShareUrl(token: string): string {
  return `${window.location.origin}/magic-up-publico/${token}`;
}
