/**
 * PLB-18 — versão de arte por item de proposta.
 *
 * Reaproveita art_file_attachments (já usado pelo ArtFileUpload para
 * mockup/proposta inteira) adicionando granularidade por item,
 * versionamento automático, especificação técnica congelada e fluxo de
 * aprovação. O upload passa pela mesma quarentena (secure-upload) do
 * fluxo existente.
 */
import { supabase } from "@/integrations/supabase/client";
import { artDecided, artPendingDecision } from "@/lib/sicoob/notification-events";
import { notifySicoobEvent } from "@/services/sicoob/notificationService";
import type { Json } from "@/integrations/supabase/types";
import { createPrivateStorageReference } from "@/lib/private-storage";
import {
  ART_FILES_BUCKET,
  uploadArtToQuarantine,
  validArtExtension,
  type ArtAttachmentStatus,
  type ArtFileAttachment,
} from "@/components/mockup/ArtFileUpload";

export type ArtReviewStatus = Exclude<ArtAttachmentStatus, "pending_review">;

export interface QuoteItemSpecSnapshot {
  technique_id: string | null;
  technique_name: string | null;
  colors_count: number | null;
  positions_count: number | null;
  area_cm2: number | null;
  width_cm: number | null;
  height_cm: number | null;
}

const SPEC_FIELDS =
  "technique_id, technique_name, colors_count, positions_count, area_cm2, width_cm, height_cm" as const;

async function fetchSpecSnapshot(quoteItemId: string): Promise<QuoteItemSpecSnapshot | null> {
  const { data, error } = await supabase
    .from("quote_item_personalizations")
    .select(SPEC_FIELDS)
    .eq("quote_item_id", quoteItemId)
    .maybeSingle();
  if (error) throw error;
  return (data as QuoteItemSpecSnapshot | null) ?? null;
}

/** Lista as versões de arte de um item, mais recente primeiro. */
export async function listQuoteItemArtVersions(quoteItemId: string): Promise<ArtFileAttachment[]> {
  const { data, error } = await supabase
    .from("art_file_attachments")
    .select("*")
    .eq("quote_item_id", quoteItemId)
    .order("version_number", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ArtFileAttachment[];
}

/** Especificação técnica atual do item, para comparar com cada versão. */
export async function fetchQuoteItemCurrentSpec(quoteItemId: string): Promise<QuoteItemSpecSnapshot | null> {
  return fetchSpecSnapshot(quoteItemId);
}

/** Link assinado de curta duração para baixar/visualizar uma versão de arte. */
export async function getArtVersionDownloadUrl(filePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from(ART_FILES_BUCKET).createSignedUrl(filePath, 60 * 5);
  if (error || !data?.signedUrl) throw error ?? new Error("Falha ao gerar link de download");
  return data.signedUrl;
}

/**
 * Envia uma nova versão de arte para um item. Congela a especificação
 * técnica atual (quote_item_personalizations) em spec_snapshot no momento
 * do envio, para que a comparação entre versões saiba exatamente o que
 * mudou depois de cada aprovação.
 */
export async function uploadQuoteItemArtVersion(
  file: File,
  { userId, quoteItemId, quoteId }: { userId: string; quoteItemId: string; quoteId?: string | null },
): Promise<ArtFileAttachment> {
  const extension = validArtExtension(file);
  if (!extension) throw new Error(`Arquivo ${file.name} não passou na validação de formato/tamanho`);

  const scanned = await uploadArtToQuarantine(file);
  if (!scanned) throw new Error(`Falha ao enviar ${file.name} para a quarentena de arquivos`);

  const specSnapshot = await fetchSpecSnapshot(quoteItemId);
  const storageReference = createPrivateStorageReference(ART_FILES_BUCKET, scanned.path);

  const { data: row, error: insertError } = await supabase
    .from("art_file_attachments")
    .insert({
      user_id: userId,
      quote_item_id: quoteItemId,
      quote_id: quoteId ?? null,
      file_url: storageReference,
      file_path: scanned.path,
      original_name: file.name,
      mime_type: file.type.length > 0 ? file.type : null,
      file_size_bytes: file.size,
      file_extension: extension,
      spec_snapshot: specSnapshot as unknown as Json | null,
    })
    .select()
    .single();

  if (insertError || !row) {
    await supabase.storage.from(ART_FILES_BUCKET).remove([scanned.path]);
    throw insertError ?? new Error(`Falha ao registrar ${file.name}`);
  }

  // SIC-114: versao nova entra em `pending_review` e ninguem era avisado —
  // a arte parava esperando alguem abrir o item por acaso.
  if (quoteId) {
    await notifySicoobEvent(
      artPendingDecision({ orderId: quoteId, artName: (row as ArtFileAttachment).original_name ?? file.name }),
    );
  }

  return row as ArtFileAttachment;
}

/**
 * Aprova, rejeita ou pede revisão de uma versão via RPC
 * `review_art_attachment` — só quem pode gerenciar a proposta do item
 * (dono da proposta ou supervisor/admin/manager) consegue.
 */
export async function reviewQuoteItemArtVersion(
  attachmentId: string,
  status: ArtReviewStatus,
  notes?: string,
): Promise<ArtFileAttachment> {
  const { data, error } = await supabase.rpc("review_art_attachment", {
    p_attachment_id: attachmentId,
    p_status: status,
    ...(notes ? { p_notes: notes } : {}),
  });
  if (error) throw error;
  const row = data as ArtFileAttachment;
  // `ArtFileAttachment` nao carrega `quote_id`; a referencia que temos e o
  // proprio item da proposta, que basta para o link do aviso.
  if (row.quote_item_id) {
    await notifySicoobEvent(
      artDecided({
        orderId: row.quote_item_id,
        artName: row.original_name,
        approved: status === "approved",
        reason: notes ?? null,
      }),
    );
  }
  return row;
}

/**
 * Compara, campo a campo, a especificação congelada numa versão com a
 * especificação atual do item — sinaliza o que mudou depois que essa versão
 * foi enviada/aprovada, antes de liberar produção com arte desatualizada.
 */
export function diffSpecSnapshot(
  snapshot: Record<string, unknown> | null | undefined,
  current: QuoteItemSpecSnapshot | null,
): Array<{ field: keyof QuoteItemSpecSnapshot; versioned: unknown; current: unknown }> {
  if (!snapshot || !current) return [];
  const fields: Array<keyof QuoteItemSpecSnapshot> = [
    "technique_id",
    "technique_name",
    "colors_count",
    "positions_count",
    "area_cm2",
    "width_cm",
    "height_cm",
  ];
  return fields
    .filter((field) => (snapshot as Record<string, unknown>)[field] !== current[field])
    .map((field) => ({ field, versioned: (snapshot as Record<string, unknown>)[field], current: current[field] }));
}
