/**
 * ShareDossierButton ? gera o link publico do Dossie BI (DOC-11).
 *
 * A edge function `bi-share-dossier` sempre soube criar o token via POST, mas
 * nenhuma tela chamava o POST: so a leitura (`PublicDossierPage`) existia, entao
 * o link publico do dossie nunca era gerado. Este botao fecha o ciclo.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, Copy, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, getSupabaseFunctionUrl } from "@/integrations/supabase/client";

interface Props {
  clientId: string;
  clientName: string;
  ramoAtividade: string | null;
}

const DIAS_DE_VALIDADE = 7;

function publicUrlFor(token: string): string {
  const base = typeof window === "undefined" ? "" : window.location.origin;
  return `${base}/dossie/${encodeURIComponent(token)}`;
}

export function ShareDossierButton({ clientId, clientName, ramoAtividade }: Props) {
  const [gerando, setGerando] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const gerarLink = async () => {
    setGerando(true);
    try {
      const { data: sessao } = await supabase.auth.getSession();
      const acesso = sessao.session?.access_token;
      if (!acesso) {
        toast.error("Faca login para compartilhar o dossie");
        return;
      }
      const resposta = await fetch(getSupabaseFunctionUrl("bi-share-dossier"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${acesso}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({
          clientId,
          clientName,
          ramoAtividade,
          expiresInDays: DIAS_DE_VALIDADE,
        }),
      });
      const corpo = (await resposta.json()) as { token?: string; error?: string };
      if (!resposta.ok || !corpo.token) {
        throw new Error(corpo.error ?? `HTTP ${resposta.status}`);
      }
      const url = publicUrlFor(corpo.token);
      setLink(url);
      try {
        await navigator.clipboard.writeText(url);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 2500);
      } catch {
        // Clipboard bloqueado (http, permissao): o link fica visivel no toast.
      }
      toast.success(`Link valido por ${DIAS_DE_VALIDADE} dias`, { description: url });
    } catch (err) {
      console.error("[ShareDossierButton] falha ao gerar link", err);
      toast.error("Falha ao gerar o link do dossie", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setGerando(false);
    }
  };

  const copiar = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  };

  return (
    <div className="flex items-center gap-1.5">
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5"
        onClick={() => { void gerarLink(); }}
        disabled={gerando}
        title="Gera um link publico do dossie deste cliente, valido por 7 dias"
      >
        {gerando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
        Compartilhar dossie
      </Button>
      {link && (
        <Button size="sm" variant="ghost" onClick={() => { void copiar(); }} title={link}>
          {copiado ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
        </Button>
      )}
    </div>
  );
}
