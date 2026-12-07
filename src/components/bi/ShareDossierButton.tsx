/**
 * ShareDossierButton — cria o link público read-only do dossiê BI (DOC-11).
 *
 * A edge `bi-share-dossier` já sabia assinar o token e `PublicDossierPage` já
 * sabia lê-lo, mas nenhum código do front fazia o POST: o dossiê só existia
 * para quem estava com a sessão aberta. Aqui o vendedor escolhe a validade,
 * gera o link e copia para mandar ao cliente.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, Copy, Loader2, Link2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  clientId: string;
  clientName: string;
  ramoAtividade: string | null;
}

interface LinkGerado {
  url: string;
  expiresAt: string;
}

const VALIDADES = [7, 15, 30] as const;

export function ShareDossierButton({ clientId, clientName, ramoAtividade }: Props) {
  const [aberto, setAberto] = useState(false);
  const [validade, setValidade] = useState<number>(7);
  const [gerando, setGerando] = useState(false);
  const [link, setLink] = useState<LinkGerado | null>(null);
  const [copiado, setCopiado] = useState(false);

  const gerar = async () => {
    if (!clientId) return;
    setGerando(true);
    try {
      const { data, error } = await supabase.functions.invoke("bi-share-dossier", {
        body: { clientId, clientName, ramoAtividade, expiresInDays: validade },
      });
      if (error) throw error;
      const resposta = data as { url?: string; expiresAt?: string } | null;
      if (!resposta?.url || !resposta.expiresAt) {
        throw new Error("O servidor não devolveu o link do dossiê.");
      }
      setLink({ url: resposta.url, expiresAt: resposta.expiresAt });
    } catch (err) {
      // A edge responde 503 quando BI_SHARE_SECRET não está configurado: é
      // indisponibilidade do serviço, não erro do vendedor.
      const indisponivel = err instanceof Error && /503|unavailable/i.test(err.message);
      toast.error("Não foi possível gerar o link", {
        description: indisponivel
          ? "O compartilhamento público está desativado no servidor. Avise o suporte."
          : err instanceof Error
            ? err.message
            : "Tente novamente.",
      });
    } finally {
      setGerando(false);
    }
  };

  const copiar = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopiado(true);
      toast.success("Link copiado", {
        description: `Válido até ${new Date(link.expiresAt).toLocaleDateString("pt-BR")}.`,
      });
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("O navegador bloqueou a cópia", { description: link.url });
    }
  };

  const fechar = () => {
    setAberto(false);
    setLink(null);
    setCopiado(false);
  };

  if (!aberto) {
    return (
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5"
        onClick={() => setAberto(true)}
        disabled={!clientId}
      >
        <Link2 className="h-4 w-4" />
        Compartilhar dossiê
      </Button>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2 rounded-lg border bg-card p-3 sm:w-auto">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium">Link público do dossiê</span>
        <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={fechar} aria-label="Fechar">
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
      {link ? (
        <>
          <p className="break-all rounded bg-muted p-2 text-xs">{link.url}</p>
          <div className="flex items-center gap-2">
            <Button size="sm" className="gap-1.5" onClick={() => { void copiar(); }}>
              {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiado ? "Copiado" : "Copiar link"}
            </Button>
            <span className="text-xs text-muted-foreground">
              expira em {new Date(link.expiresAt).toLocaleDateString("pt-BR")}
            </span>
          </div>
        </>
      ) : (
        <>
          <label className="text-xs text-muted-foreground" htmlFor="validade-dossie">
            Validade
          </label>
          <select
            id="validade-dossie"
            className="rounded border bg-background px-2 py-1 text-sm"
            value={validade}
            onChange={(event) => setValidade(Number(event.target.value))}
          >
            {VALIDADES.map((dias) => (
              <option key={dias} value={dias}>
                {dias} dias
              </option>
            ))}
          </select>
          <Button size="sm" className="gap-1.5" onClick={() => { void gerar(); }} disabled={gerando}>
            {gerando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            {gerando ? "Gerando..." : "Gerar link"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Quem abrir vê só o dossiê deste cliente, sem login e sem edição.
          </p>
        </>
      )}
    </div>
  );
}
