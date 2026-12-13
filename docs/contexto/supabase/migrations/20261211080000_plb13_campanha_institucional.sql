-- PLB-13 / SIC-031: campanha institucional (sazonal) sem lugar no portal.
-- Hoje a principal forma de compra do Sicoob (campanha por data de assembleia,
-- aniversario ou evento) nao tem entidade propria: cada pedido nasce solto,
-- sem verba, publico-alvo ou data limite vinculados a um objetivo comum.
--
-- Esta migration cria a entidade de campanha (objetivo, publico, data do
-- evento, verba e centro de custo, responsavel) e liga o pedido Sicoob a ela
-- de forma opcional. O calculo de viabilidade do cronograma (arte -> producao
-- -> transporte) usa um prazo de preparo em dias informado pelo proprio
-- responsavel da campanha, e nao uma regra fiscal/logistica fixa — nao ha
-- decisao de negocio registrada (ver PLB-58, BLOQUEADA_EXTERNA) que autorize
-- cravar prazos de producao/frete por categoria de produto.

CREATE TABLE IF NOT EXISTS public.sicoob_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cooperativa_id uuid NOT NULL REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  pa_id uuid REFERENCES public.postos_atendimento(id) ON DELETE SET NULL,
  cost_center_id uuid REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  responsavel_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  nome text NOT NULL CHECK (char_length(btrim(nome)) BETWEEN 3 AND 200),
  objetivo text CHECK (objetivo IS NULL OR char_length(objetivo) <= 2000),
  publico_alvo text CHECK (publico_alvo IS NULL OR char_length(publico_alvo) <= 2000),
  data_evento date NOT NULL,
  data_limite_recebimento date,
  verba_total numeric(14, 2) NOT NULL DEFAULT 0 CHECK (verba_total >= 0),
  prazo_preparo_dias integer CHECK (prazo_preparo_dias IS NULL OR prazo_preparo_dias > 0),
  status text NOT NULL DEFAULT 'rascunho'
    CHECK (status IN ('rascunho', 'ativa', 'encerrada', 'cancelada')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sicoob_campaigns_limite_antes_evento
    CHECK (data_limite_recebimento IS NULL OR data_limite_recebimento <= data_evento)
);

CREATE INDEX IF NOT EXISTS sicoob_campaigns_coop_idx
  ON public.sicoob_campaigns (cooperativa_id, data_evento DESC);

CREATE INDEX IF NOT EXISTS sicoob_campaigns_ativas_idx
  ON public.sicoob_campaigns (status)
  WHERE status IN ('rascunho', 'ativa');

CREATE OR REPLACE FUNCTION public.sicoob_campaigns_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS sicoob_campaigns_before_update ON public.sicoob_campaigns;
CREATE TRIGGER sicoob_campaigns_before_update
  BEFORE UPDATE ON public.sicoob_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.sicoob_campaigns_touch_updated_at();

-- O pedido pode nascer de uma campanha; a baixa da verba continua pelo fluxo
-- normal de pa_budget_allocations (nao duplicamos controle financeiro aqui).
ALTER TABLE public.sicoob_orders
  ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES public.sicoob_campaigns(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS sicoob_orders_campaign_idx
  ON public.sicoob_orders (campaign_id)
  WHERE campaign_id IS NOT NULL;

-- RLS: mesma competencia de quem mantem centro de custo (admin, gestor de
-- compras ou gestor singular da propria cooperativa); leitura liberada para
-- quem ja enxerga a cooperativa.
ALTER TABLE public.sicoob_campaigns ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.sicoob_campaigns FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sicoob_campaigns TO authenticated;

DROP POLICY IF EXISTS sicoob_campaigns_select ON public.sicoob_campaigns;
CREATE POLICY sicoob_campaigns_select ON public.sicoob_campaigns
  FOR SELECT TO authenticated
  USING (public.user_can_access_cooperativa(cooperativa_id));

DROP POLICY IF EXISTS sicoob_campaigns_write ON public.sicoob_campaigns;
CREATE POLICY sicoob_campaigns_write ON public.sicoob_campaigns
  FOR ALL TO authenticated
  USING (
    public.is_admin((SELECT auth.uid()))
    OR ((public.is_gestor_compras() OR public.user_is_comprador_singular())
        AND public.user_can_access_cooperativa(cooperativa_id))
  )
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR ((public.is_gestor_compras() OR public.user_is_comprador_singular())
        AND public.user_can_access_cooperativa(cooperativa_id))
  );
