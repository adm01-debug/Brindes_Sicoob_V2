import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { CampaignClosingRow, CampaignClosingSummary } from '@/lib/sicoob/campaignClosing';

async function buscarFechamento(campaignId: string): Promise<CampaignClosingRow[]> {
  const { data, error } = await supabase.rpc('sicoob_campaign_distribution_closing' as never, {
    p_campaign_id: campaignId,
  } as never);
  if (error) throw error;
  return (data ?? []) as unknown as CampaignClosingRow[];
}

async function buscarResumo(campaignId: string): Promise<CampaignClosingSummary | null> {
  const { data, error } = await supabase.rpc('sicoob_campaign_closing_summary' as never, {
    p_campaign_id: campaignId,
  } as never);
  if (error) throw error;
  const linha = ((data ?? []) as unknown as CampaignClosingSummary[])[0];
  return linha ?? null;
}

export function useCampaignClosing(campaignId: string | null) {
  return useQuery({
    queryKey: ['sicoob-campaign-closing', campaignId],
    queryFn: () => buscarFechamento(campaignId as string),
    enabled: Boolean(campaignId),
    staleTime: 30_000,
  });
}

export function useCampaignClosingSummary(campaignId: string | null) {
  return useQuery({
    queryKey: ['sicoob-campaign-closing-summary', campaignId],
    queryFn: () => buscarResumo(campaignId as string),
    enabled: Boolean(campaignId),
    staleTime: 30_000,
  });
}
