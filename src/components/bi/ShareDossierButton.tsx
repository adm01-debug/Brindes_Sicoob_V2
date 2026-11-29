/**
 * ShareDossierButton — gera o link público do dossiê BI.
 *
 * A página `/dossie/:token` e a edge `bi-share-dossier` já existiam, mas nada
 * criava o token: o vendedor não tinha como compartilhar. Aqui ele pede o link
 * assinado (validade 7 dias) e recebe pronto para copiar.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link2, Loader2, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  clientId: string;
  clientName: string;
  ramoAtividade: string | null;
}

interface ShareResponse {
  url?: string;
  expiresAt?: string;
  error?: string;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ShareDossierButton({ clientId, clientName, ramoAtividade }: Props) {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke<ShareResponse>("bi-share-dossier", {
        body: { clientId, clientName, ramoAtividade, expiresInDays: 7 },
      });
      if (error) throw error;
      if (!data?.url) throw new Error(data?.error ?? "Não foi possível gerar o link.");

      const copiou = await copyToClipboard(data.url);
      setCopied(copiou);
      toast.success(copiou ? "Link do dossiê copiado" : "Link do dossiê gerado", {
        description: copiou ? "Válido por 7 dias." : data.url,
      });
      setTimeout(() => setCopied(false), 4000);
    } catch (err) {
      toast.error("Falha ao gerar o link do dossiê", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="outline"
      className="gap-1.5"
      onClick={() => { void handleShare(); }}
      disabled={loading}
      title="Gera um link público do dossiê válido por 7 dias"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : copied ? (
        <Check className="h-4 w-4 text-emerald-600" />
      ) : (
        <Link2 className="h-4 w-4" />
      )}
      {copied ? "Copiado" : "Compartilhar"}
    </Button>
  );
}