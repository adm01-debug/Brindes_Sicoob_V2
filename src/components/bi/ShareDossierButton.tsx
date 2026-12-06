/**
 * ShareDossierButton — botão "Compartilhar dossiê" do BI (EDG-38).
 *
 * O POST da edge `bi-share-dossier` existia desde o início mas nunca teve
 * chamador: o vendedor não tinha como gerar o link que a rota pública
 * `/dossie/:token` já sabia validar. Este botão é esse chamador.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, Copy, Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  clientId: string;
  clientName: string;
  ramoAtividade: string | null;
}

interface ShareResult {
  url: string;
  expiresAt: string;
  /** o link já foi para a área de transferência ao ser gerado */
  copiado: boolean;
}

function formatarExpiracao(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "7 dias";
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

interface ShareRequest {
  clientId: string;
  clientName: string;
  ramoAtividade: string | null;
}

async function pedirLink(req: ShareRequest): Promise<ShareResult> {
  const { data, error } = await supabase.functions.invoke("bi-share-dossier", {
    body: { ...req, expiresInDays: 7 },
  });
  if (error) throw new Error(error.message);
  const url = (data as { url?: string } | null)?.url;
  if (!url) throw new Error("A função não devolveu um link.");
  const expiresAt = (data as { expiresAt?: string } | null)?.expiresAt;
  const ok = await copiar(url);
  toast.success("Link do dossiê gerado", {
    description: ok
      ? "Já está na área de transferência. Expira em 7 dias."
      : "Copie o link exibido abaixo. Expira em 7 dias.",
  });
  return { url, expiresAt: expiresAt ?? "", copiado: ok };
}

function describeShareError(err: unknown): string {
  const mensagem = err instanceof Error ? err.message : "Tente novamente.";
  console.error("[ShareDossierButton] falha ao gerar link", mensagem);
  if (/BI_SHARE_SECRET|503|Unavailable/i.test(mensagem)) {
    return "O compartilhamento está desligado no servidor (segredo dedicado não configurado).";
  }
  return mensagem;
}

export function ShareDossierButton({ clientId, clientName, ramoAtividade }: Props) {
  const [criando, setCriando] = useState(false);
  const [resultado, setResultado] = useState<ShareResult | null>(null);
  const [copiado, setCopiado] = useState(false);

  const gerarLink = async () => {
    setCriando(true);
    setCopiado(false);
    try {
      const link = await pedirLink({ clientId, clientName, ramoAtividade });
      setResultado(link);
      setCopiado(link.copiado);
    } catch (err) {
      toast.error("Não foi possível gerar o link do dossiê", { description: describeShareError(err) });
    } finally {
      setCriando(false);
    }
  };

  const copiarNovamente = async () => {
    if (!resultado) return;
    const ok = await copiar(resultado.url);
    setCopiado(ok);
    if (!ok) toast.error("Não foi possível copiar", { description: "Selecione o link manualmente." });
  };

  return (
    <div className="space-y-2" data-tour="share-dossier">
      <Button onClick={() => { void gerarLink(); }} disabled={criando} variant="outline" size="sm" className="gap-2">
        {criando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
        {criando ? "Gerando link..." : resultado ? "Gerar novo link" : "Compartilhar dossiê"}
      </Button>
      {resultado && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 p-2">
          <code className="max-w-full flex-1 truncate text-[11px] text-muted-foreground" title={resultado.url}>
            {resultado.url}
          </code>
          <Button onClick={() => { void copiarNovamente(); }} variant="ghost" size="sm" className="gap-1">
            {copiado ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copiado ? "Copiado" : "Copiar"}
          </Button>
          <span className="text-[11px] text-muted-foreground">
            expira em {formatarExpiracao(resultado.expiresAt)}
          </span>
        </div>
      )}
    </div>
  );
}