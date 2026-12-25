import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatCurrency } from '@/lib/format';
import { campaignService, type SicoobCampaign } from '@/services/sicoob/campaignService';
import { ALL_CAMPAIGNS, NO_CAMPAIGN, type StatusBucket } from '@/lib/sicoob/ordersReport';

export function useReportCampaigns(cooperativeId: string | null | undefined) {
  return useQuery({
    queryKey: ['sicoob-report-campaigns', cooperativeId],
    queryFn: () => campaignService.list(cooperativeId),
  });
}

export function CampaignFilter({
  value,
  onChange,
  campaigns,
  isLoading,
  hasError,
}: {
  value: string;
  onChange: (value: string) => void;
  campaigns: SicoobCampaign[];
  isLoading: boolean;
  hasError: boolean;
}) {
  return (
    <div className="space-y-1">
      <Select value={value} onValueChange={onChange} disabled={isLoading || hasError}>
        <SelectTrigger className="w-full md:w-[320px]" aria-label="Filtrar por campanha">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_CAMPAIGNS}>Todas as campanhas</SelectItem>
          <SelectItem value={NO_CAMPAIGN}>Sem campanha</SelectItem>
          {campaigns.map((campaign) => (
            <SelectItem key={campaign.id} value={campaign.id}>
              {campaign.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hasError && (
        <p role="alert" className="text-xs text-destructive">
          Não foi possível carregar as campanhas.
        </p>
      )}
    </div>
  );
}

export function StatusBreakdown({ buckets }: { buckets: StatusBucket[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {buckets.map((bucket) => (
        <Card key={bucket.label} className="border-[1.5px]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{bucket.label}</p>
            <p className="text-lg font-bold">{formatCurrency(bucket.total)}</p>
            <p className="text-xs text-muted-foreground">
              {bucket.count} {bucket.count === 1 ? 'pedido' : 'pedidos'}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
