-- SIC-031 / PLB-13: liga o orcamento (tabela `quotes`) a campanha institucional.
--
-- A `20261211080000_plb13_campanha_institucional.sql` criou a campanha e ligou
-- o pedido Sicoob (`sicoob_orders.campaign_id`), mas o orcamento ficou de fora:
-- o evento nasce de uma proposta e so vira pedido depois da aprovacao, entao a
-- verba da campanha e consumida antes de existir pedido. Sem este vinculo, a
-- tela de campanha mostra zero orcamentos e a inviabilidade so aparece tarde.

ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES public.sicoob_campaigns(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS quotes_campaign_idx
  ON public.quotes (campaign_id)
  WHERE campaign_id IS NOT NULL;

COMMENT ON COLUMN public.quotes.campaign_id IS
  'Campanha institucional que originou o orcamento (SIC-031). Opcional e independente de sicoob_orders.campaign_id, que registra o pedido gerado.';
