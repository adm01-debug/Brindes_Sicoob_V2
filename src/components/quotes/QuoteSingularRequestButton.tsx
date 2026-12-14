import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useQuotes } from "@/hooks/quotes/useQuotes";
import { toast } from "sonner";

const STATUS_SOLICITAVEIS = ["draft", "revision", "rejected_singular", "expired"];

interface Props {
  quoteId: string;
  status: string;
  paId?: string | null;
  onRequested?: () => void;
}

/**
 * SIC-054: o orçamento de Ponto de Atendimento só vai ao cliente depois da
 * aprovação da Singular. O servidor recusa 'pending'/'sent' sem essa decisão,
 * então o caminho correto é pedir a aprovação explicitamente.
 */
export function QuoteSingularRequestButton({ quoteId, status, paId, onRequested }: Props) {
  const { paId: paIdDoUsuario, isGerentePa } = useAuth();
  const { updateQuoteStatus } = useQuotes();
  const [isSending, setIsSending] = useState(false);

  const isOrcamentoDePa = Boolean(paId ?? paIdDoUsuario) || isGerentePa;
  if (!isOrcamentoDePa || !STATUS_SOLICITAVEIS.includes(status)) return null;

  const solicitar = async () => {
    setIsSending(true);
    try {
      const ok = await updateQuoteStatus(
        quoteId,
        "pending_singular_approval",
        "Solicitação de aprovação da Singular",
      );
      if (ok) {
        toast.success("Orçamento enviado para aprovação da Singular");
        onRequested?.();
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Button variant="outline" className="gap-2" onClick={solicitar} disabled={isSending}>
      {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
      {isSending ? "Solicitando..." : "Solicitar aprovação da Singular"}
    </Button>
  );
}
