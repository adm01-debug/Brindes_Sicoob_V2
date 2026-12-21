import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Quote } from "@/hooks/quotes/useQuotes";

interface QuoteCrmBadgeProps {
  quote: Pick<Quote, "synced_to_bitrix" | "bitrix_quote_id">;
  /** Id do negócio em `crm_deals` (fonte nativa do vínculo, criado por `sync_quote_to_crm`). */
  crmDealId?: string | null;
}

/**
 * Marca do CRM nativo no cabeçalho do orçamento. As colunas `synced_to_bitrix`/`bitrix_quote_id`
 * seguem como legado de leitura: o espelho Bitrix foi desligado e a fonte do vínculo agora é
 * `crm_deals.quote_id` (criado por `sync_quote_to_crm`).
 */
export function QuoteCrmBadge({ quote, crmDealId }: QuoteCrmBadgeProps) {
  const dealRef = crmDealId ? ` #${crmDealId.slice(0, 8)}` : quote.bitrix_quote_id ? ` #${quote.bitrix_quote_id}` : "";
  if (!crmDealId && !quote.synced_to_bitrix) return null;
  return (
    <Badge variant="outline" className="gap-1" title="Orçamento já enviado ao CRM">
      <RefreshCw className="h-3 w-3" />
      No CRM{dealRef}
    </Badge>
  );
}