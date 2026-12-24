import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { taxSituationLines } from "@/components/pdf/proposal/ProposalTaxes";

interface QuoteWhatsAppShareProps {
  quoteNumber: string;
  total: number;
  /** PLB-10: tributos ja dentro do valor total. */
  taxesIncluded?: string[] | null;
  /** PLB-10: tributos calculados depois, na emissao da nota. */
  taxesPending?: string[] | null;
  taxNote?: string | null;
  clientPhone?: string | null;
  validUntil?: string | null;
  approvalLink?: string | null;
  className?: string;
  variant?: "default" | "outline" | "ghost" | "secondary";
  size?: "default" | "sm" | "lg" | "icon";
}

function buildWhatsAppMessage({
  quoteNumber,
  total,
  taxesIncluded,
  taxesPending,
  taxNote,
  validUntil,
  approvalLink,
}: QuoteWhatsAppShareProps): string {
  const lines = [
    `📋 *Proposta Comercial ${quoteNumber}*`,
    "",
    `💰 Valor Total: *${total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}*`,
  ];
  // PLB-10: quem recebe a proposta pelo WhatsApp precisa da mesma situacao
  // fiscal que o PDF declara; so o total escondia o que ainda sera cobrado.
  const taxes = taxSituationLines({
    taxesIncluded: taxesIncluded ?? [],
    taxesPending: taxesPending ?? [],
    taxNote: taxNote ?? undefined,
  });
  if (taxes.length > 0) lines.push("", "🏷️ *Tributos*", ...taxes);
  if (validUntil) lines.push(`📅 Válida até: ${format(new Date(validUntil), "dd/MM/yyyy", { locale: ptBR })}`);
  if (approvalLink) lines.push("", "✅ Visualizar e aprovar proposta:", approvalLink);
  lines.push("", "Qualquer dúvida, estou à disposição! 😊");
  return encodeURIComponent(lines.join("\n"));
}

export function QuoteWhatsAppShare({
  quoteNumber,
  total,
  taxesIncluded,
  taxesPending,
  taxNote,
  clientPhone,
  validUntil,
  approvalLink,
  className,
  variant = "outline",
  size = "default",
}: QuoteWhatsAppShareProps) {
  const handleShare = () => {
    const message = buildWhatsAppMessage({ quoteNumber, total, taxesIncluded, taxesPending, taxNote, validUntil, approvalLink });
    const phone = clientPhone?.replace(/\D/g, "") || "";
    
    // Se tiver telefone, envia direto, senão abre a lista de contatos
    const url = phone
      ? `https://wa.me/55${phone}?text=${message}`
      : `https://wa.me/?text=${message}`;

    window.open(url, "_blank");
    toast.success("WhatsApp aberto!");
  };

  return (
    <Button
      onClick={handleShare}
      variant={variant}
      size={size}
      className={cn("gap-2 text-[#25D366] border-[#25D366]/30 hover:bg-[#25D366]/10", className)}
    >
      <MessageCircle className="h-4 w-4" />
      {size !== "icon" && "WhatsApp"}
    </Button>
  );
}
