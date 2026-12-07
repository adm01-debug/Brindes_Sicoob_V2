/**
 * MagicUpPublicSharePage — visualização pública de uma imagem Magic Up via /magic-up-publico/:token
 * Sem login. Respeita allow_download e allow_comments definidos no compartilhamento.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Download, ImageOff, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  commentMagicUpPublicShare,
  getMagicUpAnonId,
  normalizeComments,
  reactMagicUpPublicShare,
  viewMagicUpPublicShare,
  MAGIC_UP_PUBLIC_REACTIONS,
  type MagicUpReactionEmoji,
  type PublicShareComment,
  type PublicShareView,
} from "@/services/magic-up/magicUpPublicShareService";

function PublicHeader({ view }: { readonly view: PublicShareView }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h1 className="font-display text-xl font-bold">{view.productName}</h1>
        {view.sceneTitle && <p className="text-xs text-muted-foreground">{view.sceneTitle}</p>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {view.clientName && <Badge variant="secondary">{view.clientName}</Badge>}
        {view.aspectRatio && <Badge variant="outline">{view.aspectRatio}</Badge>}
      </div>
    </div>
  );
}

function DownloadButton({ view }: { readonly view: PublicShareView }) {
  const download = async () => {
    try {
      const response = await fetch(view.imageUrl);
      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `magic-up-${view.productName.replace(/[^\w-]+/g, "-").toLowerCase()}.jpg`;
      link.click();
      URL.revokeObjectURL(href);
    } catch {
      toast.error("Não foi possível baixar a imagem");
    }
  };
  return (
    <Button size="sm" className="gap-1.5" onClick={download}>
      <Download className="h-4 w-4" /> Baixar imagem
    </Button>
  );
}

function PublicReactionBar({ token, onReacted }: {
  readonly token: string;
  readonly onReacted: (emoji: string, reacted: boolean) => void;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const react = async (emoji: MagicUpReactionEmoji) => {
    setPending(emoji);
    try {
      const result = await reactMagicUpPublicShare({ token, emoji, anonId: getMagicUpAnonId() });
      onReacted(result.emoji, result.reacted);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível reagir");
    } finally {
      setPending(null);
    }
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {MAGIC_UP_PUBLIC_REACTIONS.map((emoji) => (
        <Button
          key={emoji}
          size="sm"
          variant="outline"
          className="h-8 px-2 text-xs"
          aria-label={`Reagir com ${emoji}`}
          disabled={pending !== null}
          onClick={() => react(emoji as MagicUpReactionEmoji)}
        >
          <span aria-hidden>{emoji}</span>
          {pending === emoji && <Loader2 className="ml-1 h-3 w-3 animate-spin" />}
        </Button>
      ))}
    </div>
  );
}

function useEnviarComentarioPublico({
  token,
  onPublished,
  comment,
  authorName,
  limpar,
}: {
  readonly token: string;
  readonly onPublished: (comment: PublicShareComment) => void;
  readonly comment: string;
  readonly authorName: string;
  readonly limpar: () => void;
}) {
  const [sending, setSending] = useState(false);
  const submit = async () => {
    const text = comment.trim();
    if (text.length < 2) return;
    setSending(true);
    try {
      const created = await commentMagicUpPublicShare({
        token,
        comment: text,
        authorName: authorName.trim() || undefined,
        anonId: getMagicUpAnonId(),
      });
      if (created) onPublished(created);
      limpar();
      toast.success("Comentário publicado");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível comentar");
    } finally {
      setSending(false);
    }
  };
  return { sending, submit };
}

function PublicCommentForm({ token, onPublished }: {
  readonly token: string;
  readonly onPublished: (comment: PublicShareComment) => void;
}) {
  const [authorName, setAuthorName] = useState("");
  const [comment, setComment] = useState("");
  const { sending, submit } = useEnviarComentarioPublico({
    token,
    onPublished,
    comment,
    authorName,
    limpar: () => setComment(""),
  });

  return (
    <div className="space-y-2">
      <Input
        value={authorName}
        onChange={(event) => setAuthorName(event.target.value)}
        placeholder="Seu nome (opcional)"
        maxLength={80}
        className="text-sm"
      />
      <Textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        placeholder="Escreva um comentário…"
        maxLength={500}
        className="min-h-[72px] text-sm"
      />
      <Button size="sm" className="gap-1.5" onClick={submit} disabled={sending || comment.trim().length < 2}>
        {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
        Publicar comentário
      </Button>
    </div>
  );
}

function PublicComments({ token, comments, onPublished }: {
  readonly token: string;
  readonly comments: PublicShareComment[];
  readonly onPublished: (comment: PublicShareComment) => void;
}) {
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold">Comentários</h2>
      <PublicCommentForm token={token} onPublished={onPublished} />
      {comments.length === 0
        ? <p className="text-xs text-muted-foreground">Nenhum comentário ainda.</p>
        : (
          <ul className="space-y-2">
            {comments.map((item) => (
              <li key={item.id} className="rounded-lg border bg-muted/30 p-2">
                <p className="text-xs font-medium">{item.author_name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground break-words">{item.comment}</p>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}

function PublicShareContent({ token, view, onReacted, onPublished }: {
  readonly token: string;
  readonly view: PublicShareView;
  readonly onReacted: (emoji: string, reacted: boolean) => void;
  readonly onPublished: (comment: PublicShareComment) => void;
}) {
  return (
    <div className="w-full max-w-3xl mx-auto px-3 py-6 space-y-4 animate-fade-in">
      <PublicHeader view={view} />
      <div className="overflow-hidden rounded-xl border bg-card">
        <img src={view.imageUrl} alt={view.productName} className="w-full object-contain" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PublicReactionBar token={token} onReacted={onReacted} />
        {view.allowDownload && <DownloadButton view={view} />}
      </div>
      {view.allowComments && <PublicComments token={token} comments={view.comments} onPublished={onPublished} />}
      <p className="pt-2 text-center text-[10px] text-muted-foreground">Imagem criada com Magic Up · Promo Brindes</p>
    </div>
  );
}

function PublicShareState({ icon, title, description }: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly description: string;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-2 px-4 text-center">
      <div className={cn("flex h-14 w-14 items-center justify-center rounded-full bg-muted")}>{icon}</div>
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function usePublicShareView(token: string | undefined) {
  const [view, setView] = useState<PublicShareView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    viewMagicUpPublicShare(token, getMagicUpAnonId())
      .then((payload) => { if (!cancelled) { setView(payload); setError(null); } })
      .catch((err: Error) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  return { view, setView, error, loading };
}

export default function MagicUpPublicSharePage() {
  const { token } = useParams<{ token: string }>();
  const { view, setView, error, loading } = usePublicShareView(token);

  const onReacted = useCallback((emoji: string, reacted: boolean) => {
    setView((current) => {
      if (!current) return current;
      const reactions = { ...current.reactions };
      const next = (reactions[emoji] ?? 0) + (reacted ? 1 : -1);
      if (next > 0) reactions[emoji] = next;
      else delete reactions[emoji];
      return { ...current, reactions };
    });
  }, [setView]);

  const onPublished = useCallback((comment: PublicShareComment) => {
    setView((current) => current ? { ...current, comments: [...current.comments, ...normalizeComments([comment])] } : current);
  }, [setView]);

  return (
    <>
      <Helmet>
        <title>{view ? `${view.productName} · Magic Up` : "Imagem Magic Up"}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      {loading && (
        <div className="w-full max-w-3xl mx-auto px-3 py-6 space-y-3">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="aspect-square w-full rounded-xl" />
        </div>
      )}
      {!loading && error && (
        <PublicShareState
          icon={<ImageOff className="h-6 w-6 text-muted-foreground" />}
          title="Link indisponível"
          description={error}
        />
      )}
      {!loading && !error && view && token && (
        <PublicShareContent token={token} view={view} onReacted={onReacted} onPublished={onPublished} />
      )}
    </>
  );
}
