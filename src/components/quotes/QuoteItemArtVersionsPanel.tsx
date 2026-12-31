/**
 * PLB-18 — versões de arte do item: upload, especificação técnica
 * congelada, comparação com a especificação atual e fluxo de aprovação.
 * A permissão de aprovar/rejeitar é decidida no banco (RPC
 * review_art_attachment); aqui só evitamos oferecer o botão a quem não
 * pode, mas um clique sem permissão simplesmente falha com toast de erro.
 */
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { AlertTriangle, CheckCircle2, Download, Loader2, Upload, XCircle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { ArtFileAttachment, ArtAttachmentStatus } from "@/components/mockup/ArtFileUpload";
import { useQuoteItemArtVersions } from "@/hooks/quotes/useQuoteItemArtVersions";
import { getArtVersionDownloadUrl } from "@/services/quoteItemArtVersionService";

const STATUS_LABEL: Record<ArtAttachmentStatus, string> = {
  pending_review: "Aguardando revisão",
  approved: "Aprovada",
  rejected: "Rejeitada",
  revision_requested: "Revisão solicitada",
  invalidated: "Aprovação invalidada",
};

const STATUS_BADGE_CLASS: Record<ArtAttachmentStatus, string> = {
  pending_review: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  approved: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  rejected: "bg-destructive/10 text-destructive border-destructive/20",
  revision_requested: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  invalidated: "bg-amber-500/10 text-amber-600 border-amber-500/20",
};

function StatusBadge({ status }: { status?: ArtAttachmentStatus }) {
  const resolved = status ?? "pending_review";
  return <Badge variant="outline" className={STATUS_BADGE_CLASS[resolved]}>{STATUS_LABEL[resolved]}</Badge>;
}

async function handleDownload(version: ArtFileAttachment) {
  try {
    const url = await getArtVersionDownloadUrl(version.file_path);
    window.open(url, "_blank");
  } catch {
    toast.error("Falha ao gerar link de download");
  }
}

function SpecDiffWarning({ diff }: { diff: Array<{ field: string }> }) {
  if (diff.length === 0) return null;
  return (
    <div className="flex items-start gap-1.5 text-xs text-amber-600 mt-1">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
      <span>Especificação técnica do item mudou desde esta versão ({diff.length} campo(s)) — confira antes de produzir.</span>
    </div>
  );
}

function ReviewActions({
  isReviewing,
  onReview,
}: {
  isReviewing: boolean;
  onReview: (status: "approved" | "rejected" | "revision_requested") => void;
}) {
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        disabled={isReviewing}
        onClick={() => onReview("approved")}
        className="h-7 px-2 text-xs gap-1 text-emerald-600 hover:text-emerald-600"
      >
        <CheckCircle2 className="h-3.5 w-3.5" /> Aprovar
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={isReviewing}
        onClick={() => onReview("revision_requested")}
        className="h-7 px-2 text-xs gap-1 text-orange-600 hover:text-orange-600"
      >
        <RotateCcw className="h-3.5 w-3.5" /> Pedir revisão
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={isReviewing}
        onClick={() => onReview("rejected")}
        className="h-7 px-2 text-xs gap-1 text-destructive hover:text-destructive"
      >
        <XCircle className="h-3.5 w-3.5" /> Rejeitar
      </Button>
    </>
  );
}

function VersionRow({
  version,
  diff,
  isReviewing,
  onReview,
}: {
  version: ArtFileAttachment;
  diff: Array<{ field: string }>;
  isReviewing: boolean;
  onReview: (status: "approved" | "rejected" | "revision_requested") => void;
}) {
  // SIC-070: rejeitada ou em revisão mantém o status, mas o item mudou depois dela.
  const invalidated = version.status === "invalidated" || Boolean(version.invalidation_reason);
  const canReview = version.status !== "approved" && !invalidated;
  return (
    <div className="rounded-md border border-border p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Badge variant="secondary" className="shrink-0">v{version.version_number ?? 1}</Badge>
          <span className="text-sm font-medium truncate">{version.original_name}</span>
        </div>
        <StatusBadge status={version.status} />
      </div>
      {invalidated ? (
        <p role="alert" className="text-xs text-amber-600">
          {version.invalidation_reason} Envie uma nova versão.
        </p>
      ) : (
        <SpecDiffWarning diff={diff} />
      )}
      {version.reviewer_notes && (
        <p className="text-xs text-muted-foreground italic">"{version.reviewer_notes}"</p>
      )}
      <div className="flex items-center gap-1.5 pt-1">
        <Button size="sm" variant="ghost" onClick={() => handleDownload(version)} className="h-7 px-2 text-xs gap-1">
          <Download className="h-3.5 w-3.5" /> Baixar
        </Button>
        {canReview && <ReviewActions isReviewing={isReviewing} onReview={onReview} />}
      </div>
    </div>
  );
}

function UploadVersionButton({ isUploading, onUpload }: { isUploading: boolean; onUpload: (files: FileList | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={isUploading}
        onClick={() => inputRef.current?.click()}
        className="h-7 px-2 text-xs gap-1"
      >
        {isUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
        Nova versão
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".ai,.eps,.pdf,.svg,.cdr"
        className="hidden"
        onChange={(e) => onUpload(e.target.files)}
      />
    </>
  );
}

function useArtVersionActions(quoteItemId: string) {
  const { versions, isLoading, isUploading, isReviewing, upload, review, diffFor } =
    useQuoteItemArtVersions(quoteItemId);
  const [pendingReview, setPendingReview] = useState<string | null>(null);

  const handleUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      await upload(file);
      toast.success("Nova versão de arte enviada");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao enviar arte");
    }
  };

  const handleReview = async (attachmentId: string, status: "approved" | "rejected" | "revision_requested") => {
    setPendingReview(attachmentId);
    try {
      await review(attachmentId, status);
      toast.success(status === "approved" ? "Versão aprovada" : status === "rejected" ? "Versão rejeitada" : "Revisão solicitada");
    } catch (error) {
      // O banco explica a recusa (ex.: a especificação mudou desde o envio).
      toast.error("Sem permissão ou falha ao registrar a revisão", {
        description: (error as { message?: string } | null)?.message,
      });
    } finally {
      setPendingReview(null);
    }
  };

  return { versions, isLoading, isUploading, isReviewing, pendingReview, diffFor, handleUpload, handleReview };
}

export function QuoteItemArtVersionsPanel({ quoteItemId }: { quoteItemId: string }) {
  const { versions, isLoading, isUploading, isReviewing, pendingReview, diffFor, handleUpload, handleReview } =
    useArtVersionActions(quoteItemId);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-foreground">Versões de arte ({versions.length})</h4>
        <UploadVersionButton isUploading={isUploading} onUpload={handleUpload} />
      </div>
      <Separator />
      {isLoading && <p className="text-xs text-muted-foreground">Carregando versões…</p>}
      {!isLoading && versions.length === 0 && (
        <p className="text-xs text-muted-foreground">Nenhuma versão de arte enviada para este item ainda.</p>
      )}
      <div className="space-y-2">
        {versions.map((version) => (
          <VersionRow
            key={version.id}
            version={version}
            diff={diffFor(version)}
            isReviewing={isReviewing && pendingReview === version.id}
            onReview={(status) => handleReview(version.id, status)}
          />
        ))}
      </div>
    </div>
  );
}
