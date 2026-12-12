/**
 * useQuoteCampaign — campanhas institucionais que aceitam orçamento.
 *
 * PLB-13/SIC-031: o cooperado pede o brinde de uma campanha (assembleia,
 * aniversário da cooperativa). O orçamento passa a carregar `campaign_id` e o
 * pedido herda o vínculo na conversão. Só campanha `ativa` ou `rascunho` aceita
 * orçamento novo — o gatilho `quote_campaign_ativa` recusa o resto no banco.
 */
import { useCallback, useEffect, useState } from 'react';
import { campaignService, type SicoobCampaign } from '@/services/sicoob/campaignService';
import { logger } from '@/lib/logger';

const STATUSES_QUE_ACEITAM_ORCAMENTO: ReadonlyArray<SicoobCampaign['status']> = ['ativa', 'rascunho'];

export function useQuoteCampaign() {
  const [campanhas, setCampanhas] = useState<SicoobCampaign[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const todas = await campaignService.list();
      setCampanhas(todas.filter((c) => STATUSES_QUE_ACEITAM_ORCAMENTO.includes(c.status)));
      setErro(null);
    } catch (err: unknown) {
      // Campanha é vínculo opcional: falha aqui não pode travar o orçamento.
      logger.error('useQuoteCampaign: falha ao carregar campanhas', err);
      setErro(err instanceof Error ? err.message : String(err));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return { campanhas, carregando, erro, recarregar: carregar };
}
