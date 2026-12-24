import { useCallback, useEffect, useRef } from "react";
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

function useOrderConversion(quoteId: string, onConverted?: () => void) {
  const { currentOrg } = useOrganization();
  const navigate = useNavigate();
  const { mutate: convert, isPending } = useConvertQuoteToOrder();
  const convertQuote = () => convert({ quoteId, organizationId: currentOrg?.id || null }, {
    onSuccess: (order) => {
      navigate(`/sicoob/pedidos/${order.id}`);
      onConverted?.();
      // O servidor resolve destinatário, número e link do pedido pela referência.
      void sendTransactionalEmail({ event_type: "order_created", order_id: order.id });
    },
  });
  return { convertQuote, isPending };
}

/**
 * Guarda síncrona contra duplo clique.
 *
 * `isConverting` (de `useMutation`) só vira `true` no próximo render, então dois
 * cliques no mesmo tick passavam os dois e a RPC `convert_quote_to_sicoob_order`
 * era chamada duas vezes — o segundo toast de sucesso aparecia duplicado. O
 * `ref` barra antes de sair do handler, e o efeito o destrava quando a mutação
 * termina, para que uma falha (rede, permissão) não deixe o botão morto.
 */
function useConversaoUnica(converter: () => void, convertendo: boolean) {
  const emCurso = useRef(false);
  useEffect(() => {
    if (!convertendo) emCurso.current = false;
  }, [convertendo]);
  return useCallback(() => {
    if (emCurso.current) return;
    emCurso.current = true;
    converter();
  }, [converter]);
}

export function QuoteConvertToOrder({ quoteId, status, onConverted, open, onOpenChange, hideTrigger = false }: QuoteConvertToOrderProps) {
  const { convertQuote: handleConvert, isPending: isConverting } = useOrderConversion(quoteId, onConverted);
  const converterUmaVez = useConversaoUnica(handleConvert, isConverting);

  if (status !== "approved" && status !== "approved_singular") return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {!hideTrigger && <AlertDialogTrigger asChild>
        <Button className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isConverting}>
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
            onClick={converterUmaVez}
            data-testid="quote-convert-confirm"
            className="bg-primary hover:bg-primary/90"
            disabled={isConverting}
          >
            {isConverting ? "Convertendo..." : "Confirmar Conversão"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
