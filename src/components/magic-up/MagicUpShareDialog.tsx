/**
 * MagicUpShareDialog — gera e gerencia o link público de uma imagem Magic Up.
 * O link expõe a imagem (download/comentários opcionais) via /magic-up-publico/:token.
 */
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check, Copy, Link2, Loader2, Power } from "lucide-react";
import { toast } from "sonner";
import { publicShareUrl } from "@/services/magic-up/magicUpCollaborationService";
import { useGenerationShares } from "@/hooks/useMagicUpCollaboration";

const EXPIRY_OPTIONS = [
  { value: "7", label: "7 dias" },
  { value: "30", label: "30 dias" },
  { value: "90", label: "90 dias" },
  { value: "never", label: "Sem validade" },
] as const;

interface Props {
  readonly generationId: string | null;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

function ShareLinkBox({ url }: { readonly url: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-2">
      <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
      <p className="flex-1 truncate text-xs">{url}</p>
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5"
        onClick={() => {
          navigator.clipboard?.writeText(url);
          toast.success("Link copiado");
        }}
      >
        <Copy className="h-3.5 w-3.5" /> Copiar
      </Button>
    </div>
  );
}

function ActiveShare({ url, allowDownload, allowComments, expiresAt, revoking, onRevoke }: {
  readonly url: string;
  readonly allowDownload: boolean;
  readonly allowComments: boolean;
  readonly expiresAt: string | null;
  readonly revoking: boolean;
  readonly onRevoke: () => void;
}) {
  return (
    <div className="space-y-3">
      <ShareLinkBox url={url} />
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">{allowDownload ? "Download liberado" : "Somente visualização"}</Badge>
        <Badge variant="secondary">{allowComments ? "Comentários abertos" : "Sem comentários"}</Badge>
        <Badge variant="outline">{expiresAt ? `Expira em ${new Date(expiresAt).toLocaleDateString("pt-BR")}` : "Sem validade"}</Badge>
      </div>
      <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={onRevoke} disabled={revoking}>
        {revoking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
        Desativar link público
      </Button>
    </div>
  );
}

function CreateShareForm({ generationId }: { readonly generationId: string }) {
  const { create } = useGenerationShares(generationId);
  const [allowDownload, setAllowDownload] = useState(true);
  const [allowComments, setAllowComments] = useState(true);
  const [expiry, setExpiry] = useState<string>("30");

  const submit = async () => {
    await create.mutateAsync({
      allowDownload,
      allowComments,
      expiresInDays: expiry === "never" ? null : Number(expiry),
    });
    toast.success("Link público criado");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="magicup-share-download" className="text-sm">Permitir download da imagem</Label>
        <Switch id="magicup-share-download" checked={allowDownload} onCheckedChange={setAllowDownload} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="magicup-share-comments" className="text-sm">Permitir comentários de quem receber</Label>
        <Switch id="magicup-share-comments" checked={allowComments} onCheckedChange={setAllowComments} />
      </div>
      <div className="space-y-1.5">
        <Label className="text-sm">Validade do link</Label>
        <Select value={expiry} onValueChange={setExpiry}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {EXPIRY_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <Button className="w-full gap-1.5" onClick={submit} disabled={create.isPending}>
        {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        Gerar link público
      </Button>
    </div>
  );
}

export function MagicUpShareDialog({ generationId, open, onOpenChange }: Props) {
  const { activeShare, revoke } = useGenerationShares(open ? generationId : null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Link2 className="h-4 w-4" /> Compartilhar imagem</DialogTitle>
          <DialogDescription>
            O cliente abre a imagem em uma página pública, sem login, e pode reagir
            {activeShare?.allow_comments ? " e comentar" : ""}.
          </DialogDescription>
        </DialogHeader>
        {!generationId && <p className="text-sm text-muted-foreground">Gere uma imagem para poder compartilhar.</p>}
        {generationId && activeShare && (
          <ActiveShare
            url={publicShareUrl(activeShare.share_token)}
            allowDownload={activeShare.allow_download}
            allowComments={activeShare.allow_comments}
            expiresAt={activeShare.expires_at}
            revoking={revoke.isPending}
            onRevoke={() => revoke.mutate(activeShare.id)}
          />
        )}
        {generationId && !activeShare && <CreateShareForm generationId={generationId} />}
      </DialogContent>
    </Dialog>
  );
}
