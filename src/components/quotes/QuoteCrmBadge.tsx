import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface QuoteCrmBadgeProps {
  /** Id do negócio em `crm_deals` (fonte única do vínculo, criado por `sync_quote_to_crm`). */
  crmDealId?: string | null;
}

/**
 * Marca do CRM nativo no cabeçalho do orçamento. A fonte do vínculo é `crm_deals.quote_id`
 * (PLC-42); as colunas legadas do Bitrix24 saíram de `quotes` na PLC-43.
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
