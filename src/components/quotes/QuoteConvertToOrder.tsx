import { useRef } from "react";
import { Package, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useConvertQuoteToOrder } from "@/hooks/orders/useOrders";
import { sendTransactionalEmail } from "@/hooks/useTransactionalEmail";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface QuoteConvertToOrderProps {
  quoteId: string;
  status: string;
  onConverted?: () => void;
  /** Abre a confirmação por fora, para quem já tem o próprio botão. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

/**
 * QA-13: a conversao e P0 checkout. Enquanto a requisicao esta no ar o botao
 * fica desabilitado e cliques repetidos caem no mesmo mutate pendente — o
 * TanStack Query nao dispara a segunda chamada.
 */
function useOrderConversion(quoteId: string, onConverted?: () => void) {
  const { currentOrg } = useOrganization();
  const navigate = useNavigate();
  const { mutate: convert, isPending } = useConvertQuoteToOrder();
  // QA-13: `disabled` so vale depois do re-render; dois cliques no mesmo tick
  // passariam. A trava precisa ser sincrona.
  const enviandoRef = useRef(false);
  const convertQuote = () => {
    if (enviandoRef.current) return;
    enviandoRef.current = true;
    convert({ quoteId, organizationId: currentOrg?.id || null }, {
    onError: () => {
      enviandoRef.current = false;
    },
    onSuccess: (order) => {
      navigate(`/sicoob/pedidos/${order.id}`);
      onConverted?.();
      // O servidor resolve destinatário, número e link do pedido pela referência.
      void sendTransactionalEmail({ event_type: "order_created", order_id: order.id });
    },
    });
  };
  return { convertQuote, isPending };
}

export function QuoteConvertToOrder({ quoteId, status, onConverted, open, onOpenChange, hideTrigger = false }: QuoteConvertToOrderProps) {
  const { convertQuote: handleConvert, isPending: isConverting } = useOrderConversion(quoteId, onConverted);

  if (status !== "approved" && status !== "approved_singular") return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {!hideTrigger && <AlertDialogTrigger asChild>
        <Button className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isConverting} data-testid="quote-convert-open">
          <Package className="h-4 w-4" />
          {isConverting ? "Convertendo..." : "Converter em Pedido"}
        </Button>
      </AlertDialogTrigger>}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-primary" />
            Converter Orçamento em Pedido?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Esta ação criará um novo pedido com base nos dados deste orçamento aprovado.
            Os itens, valores e informações do cliente serão copiados automaticamente.
            O status do orçamento será atualizado para "Convertido".
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConvert}
            className="bg-primary hover:bg-primary/90"
            disabled={isConverting}
            data-testid="quote-convert-confirm"
          >
            {isConverting ? "Convertendo..." : "Confirmar Conversão"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
