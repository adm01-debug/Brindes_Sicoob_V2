/**
 * ConvertedQuoteNotice — avisa que o orçamento virou pedido e por isso não aceita
 * mais alteração, com atalho para o pedido vinculado.
 *
 * Recuperado de `src/pages/QuoteDetailPage.tsx`, apagada pela #499: a tela roteada
 * (`QuoteViewPage`) herdou a trava de edição (`EDITABLE_QUOTE_STATUSES` em
 * `src/lib/quote-status-config.ts` não inclui `converted`, então "Editar" fica
 * desabilitado) mas ficou sem a explicação e sem o caminho para o pedido — o
 * usuário via o botão morto e não sabia por quê.
 */
import { useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useLinkedOrder } from "./QuoteOrderBadge";

interface ConvertedQuoteNoticeProps {
  quoteId: string;
  status: string | null | undefined;
}

export function ConvertedQuoteNotice({ quoteId, status }: ConvertedQuoteNoticeProps) {
  const navigate = useNavigate();
  const order = useLinkedOrder(status === "converted" ? quoteId : "");

  if (status !== "converted") return null;

  return (
    <Alert data-testid="converted-quote-notice">
      <Lock className="h-4 w-4" />
      <AlertTitle>Orçamento convertido em pedido</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>
          Este orçamento está em modo somente leitura. Para alterações, edite o pedido vinculado.
        </p>
        {order && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/pedidos/${order.id}`)}
          >
            Abrir pedido {order.order_number}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
