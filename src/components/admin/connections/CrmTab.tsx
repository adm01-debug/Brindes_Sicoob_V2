import { SellerCrmMapPanel } from "./SellerCrmMapPanel";
import { CrmDealsPanel } from "./CrmDealsPanel";

/**
 * Aba CRM — substitui a antiga integração Bitrix24.
 * O CRM é nativo: `crm_deals` (negócios) e `seller_crm_map` (vínculo vendedor ↔ responsável).
 */
export function CrmTab() {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4">
        <p className="text-sm font-medium">CRM nativo</p>
        <p className="text-xs text-muted-foreground">
          Negócios criados pelo botão <strong>Sincronizar com CRM</strong> nos orçamentos enviados ou aprovados.
          Não há mais dependência do Bitrix24: os dados ficam no banco do próprio sistema.
        </p>
      </div>
      <CrmDealsPanel />
      <SellerCrmMapPanel />
    </div>
  );
}