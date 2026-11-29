import { Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useOpportunities } from "@/hooks/useCommercialIntelligence";

export function OpportunitiesCard({ days = 30, categoryId, supplierId, productId }: { days?: number; categoryId?: string | null; supplierId?: string | null; productId?: string | null }) {
  const { data: opportunities, isLoading } = useOpportunities(days, categoryId, supplierId, productId);

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3"><Skeleton className="h-5 w-48" /></CardHeader>
        <CardContent className="space-y-2">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 rounded" />)}
        </CardContent>
      </Card>
    );
  }

  const header = (
    <CardHeader className="pb-3">
      <CardTitle className="text-base flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg skin-icon flex items-center justify-center">
          <Target className="h-3.5 w-3.5" />
        </div>
        Oportunidades — cotado e não vendido
        {opportunities?.length ? <Badge variant="secondary" className="text-[10px]">{opportunities.length}</Badge> : null}
      </CardTitle>
    </CardHeader>
  );

  if (!opportunities?.length) {
    return (
      <Card>
        {header}
        <CardContent>
          <p className="text-sm text-muted-foreground">Nenhum produto cotado sem conversão no período.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      {header}
      <CardContent className="space-y-2">
        {opportunities.map((item) => (
          <div
            key={`${item.productSku ?? item.productId}-${item.reason}`}
            className="flex items-center gap-3 rounded-lg border border-border/60 p-2"
          >
            {item.productImage ? (
              <img src={item.productImage} alt="" className="h-9 w-9 rounded object-cover" loading="lazy" />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded bg-muted">
                <Target className="h-4 w-4 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{item.productName || "Produto"}</p>
              <p className="text-xs text-muted-foreground">
                {item.quoteCount} orçamento(s) · {item.orderCount} pedido(s) · {item.reason}
              </p>
            </div>
            <Badge variant="outline" className="shrink-0 text-[10px]">{item.conversionRate}%</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}