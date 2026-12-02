/**
 * ChurnRiskBanner — alerta de risco de churn no topo do BI.
 * Só aparece quando severity === "high" ou "medium".
 * Inclui linha de "última categoria comprada" para dar gancho de reativação.
 */
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Phone, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChurnRisk } from "@/hooks/bi/useChurnRisk";
import { BIDataSourceBadge } from "./BIDataSourceBadge";
import { useClientCategoryAffinity } from "@/hooks/bi/useClientCategoryAffinity";

interface Props {
  clientId: string;
  clientName: string;
  clientPhone?: string | null;
}

function buildReactivationHook(favorite: ReturnType<typeof useClientCategoryAffinity>["favorite"], daysSinceLastOrder: number | null): string | null {
  if (!favorite || daysSinceLastOrder === null) return null;
  return `Última categoria forte: "${favorite.label}" (${favorite.revenueSharePct.toFixed(0)}% do histórico) — gancho natural de reativação.`;
}

function buildWhatsappMessage(clientName: string, favoriteLabel?: string): string {
  if (favoriteLabel) {
    return `Olá ${clientName}! Tudo bem? Faz um tempo que não conversamos — preparei novidades em ${favoriteLabel} para você.`;
  }
  return `Olá ${clientName}! Tudo bem? Faz um tempo que não conversamos — preparei algumas novidades para você.`;
}

function getRiskTheme(isHigh: boolean) {
  return isHigh
    ? {
        card: "border-red-500/40 bg-gradient-to-r from-red-500/10 via-red-500/5 to-transparent",
        icon: "bg-red-500/20 text-red-600 dark:text-red-400",
        badge: "bg-red-500/15 text-red-700 dark:text-red-300",
      }
    : {
        card: "border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent",
        icon: "bg-amber-500/20 text-amber-600 dark:text-amber-400",
        badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
      };
}

/**
 * O disparo para o cliente real não sai de histórico simulado (ADM-34): a
 * mensagem citaria uma categoria e uma recência que não são dele.
 */
function ContactCta({ clientPhone, clientName, favoriteLabel, isHigh, isMock }: {
  clientPhone?: string | null;
  clientName: string;
  favoriteLabel?: string;
  isHigh: boolean;
  isMock: boolean;
}) {
  if (!clientPhone || isMock) return null;
  const texto = encodeURIComponent(buildWhatsappMessage(clientName, favoriteLabel));
  return (
    <Button
      size="sm"
      variant={isHigh ? "default" : "outline"}
      className={cn("gap-2 shrink-0", isHigh && "bg-red-600 hover:bg-red-700 text-white")}
      asChild
    >
      <a
        href={`https://wa.me/${clientPhone.replace(/\D/g, "")}?text=${texto}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Phone className="h-4 w-4" />
        Ligar / WhatsApp
      </a>
    </Button>
  );
}

export function ChurnRiskBanner({ clientId, clientName, clientPhone }: Props) {
  const risk = useChurnRisk(clientId);
  const cats = useClientCategoryAffinity(clientId);
  if (!risk.atRisk) return null;

  const isHigh = risk.severity === "high";
  const favorite = cats.favorite;
  const reactivationHook = buildReactivationHook(favorite, risk.daysSinceLastOrder);
  const theme = getRiskTheme(isHigh);

  return (
    <Card
      className={cn(
        "border-[1.5px] overflow-hidden",
        theme.card,
      )}
    >
      <CardContent className="p-4 flex items-start gap-3 flex-wrap">
        <div
          className={cn(
            "h-10 w-10 rounded-xl flex items-center justify-center shrink-0",
            theme.icon,
          )}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-[240px]">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-display font-semibold text-sm">
              {isHigh ? "⚠ Risco alto de churn" : "Atenção: cadência caindo"}
            </h3>
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] border-0",
                theme.badge,
              )}
            >
              {isHigh ? "ALTA" : "MÉDIA"}
            </Badge>
            {/* ADM-34: o veredito do modo de demonstração não pode passar por real. */}
            <BIDataSourceBadge isMock={risk.isMock} isUnavailable={risk.isUnavailable} hasData somenteQuandoRelevante />
          </div>
          {risk.reason && (
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{risk.reason}</p>
          )}
          {reactivationHook && (
            <p className="text-xs text-foreground/70 mt-1 leading-relaxed inline-flex items-center gap-1">
              <Layers className="h-3 w-3 text-violet-500" />
              {reactivationHook}
            </p>
          )}
          <p className="text-xs text-foreground/80 mt-1.5 font-medium">
            ➜ {risk.suggestedAction}
          </p>
        </div>
        <ContactCta clientPhone={clientPhone} clientName={clientName} favoriteLabel={favorite?.label} isHigh={isHigh} isMock={risk.isMock} />
      </CardContent>
    </Card>
  );
}
