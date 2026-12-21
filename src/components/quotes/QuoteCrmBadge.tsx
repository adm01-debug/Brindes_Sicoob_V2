import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface QuoteCrmBadgeProps {
  /** Negócio de `crm_deals` vinculado ao orçamento (`sync_quote_to_crm`). */
  crmDealId: string | null | undefined;
}

/**
 * Marca do CRM nativo no cabeçalho do orçamento. A fonte do vínculo é
 * `crm_deals.quote_id` (criado por `sync_quote_to_crm`); o espelho Bitrix24 foi
 * desligado e as colunas legadas de `quotes` foram removidas (PLC-42/PLC-43).
 */
export function QuoteCrmBadge({ crmDealId }: QuoteCrmBadgeProps) {
  if (!crmDealId) return null;
  return (
    <Badge variant="outline" className="gap-1" title="Orçamento já enviado ao CRM">
      <RefreshCw className="h-3 w-3" />
      No CRM #{crmDealId.slice(0, 8)}
    </Badge>
  );
}
