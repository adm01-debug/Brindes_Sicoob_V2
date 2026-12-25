-- PLA-T090 (correcao): `sicoob_campaign_closing_summary` e usada pela UI e pela
-- guarda de encerramento. A versao anterior devolvia no maximo UMA linha — e
-- errado: um item pode ter varios destinos, e o `max()` sobre o `order_item_id`
-- fazia o Postgres aplicar MAX em uuid (erro em runtime, nao no gate estatico).
--
-- Aqui o resumo soma em cima do extrato inteiro, sem agregar uuid.
-- Tambem corrigimos `valor_planejado`: passa a vir do pedido (a soma dos itens
-- do pedido), nao da linha da campanha, que pode ter pa_id nulo.

CREATE OR REPLACE FUNCTION public.sicoob_campaign_closing_summary(p_campaign_id uuid)
RETURNS TABLE (
  destinos integer,
  itens integer,
  valor_planejado numeric,
  valor_perdido numeric,
  valor_creditado numeric,
  valor_reembolsado numeric,
  itens_em_aberto integer,
  pode_encerrar boolean,
  motivo_bloqueio text
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $function$
DECLARE
  v_status text;
  v_destinos integer;
  v_itens integer;
  v_planejado numeric;
  v_perdido numeric;
  v_creditado numeric;
  v_reembolsado numeric;
  v_abertos integer;
BEGIN
  SELECT c.status INTO v_status
  FROM public.sicoob_campaigns c
  WHERE c.id = p_campaign_id
    AND public.user_can_access_cooperativa(c.cooperative_id);

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'campanha inexistente ou sem acesso' USING ERRCODE = '42501';
  END IF;

  SELECT
    count(DISTINCT f.pa_id)::integer,
    count(*)::integer,
    COALESCE(sum(f.incident_value), 0),
    COALESCE(sum(f.credit_value), 0),
    COALESCE(sum(f.refund_value), 0),
    count(*) FILTER (WHERE NOT f.fecha_em_quantidade)::integer
  INTO v_destinos, v_itens, v_perdido, v_creditado, v_reembolsado, v_abertos
  FROM public.sicoob_campaign_distribution_closing(p_campaign_id) f;

  SELECT COALESCE(sum(o.total_amount), 0)
  INTO v_planejado
  FROM public.sicoob_orders o
  WHERE o.campaign_id = p_campaign_id
    AND public.user_can_access_cooperativa(o.cooperative_id);

  RETURN QUERY SELECT
    v_destinos,
    v_itens,
    v_planejado,
    v_perdido,
    v_creditado,
    v_reembolsado,
    v_abertos,
    -- Encerrar exige tudo distribuido; avaria resolvida por credito nao bloqueia.
    v_status IN ('ativa', 'rascunho')
      AND NOT EXISTS (
        SELECT 1 FROM public.sicoob_campaign_distribution_closing(p_campaign_id) f
        WHERE f.pendente_distribuicao <> 0
      ),
    CASE
      WHEN v_status IN ('encerrada', 'cancelada') THEN 'Campanha já encerrada ou cancelada.'
      WHEN EXISTS (
        SELECT 1 FROM public.sicoob_campaign_distribution_closing(p_campaign_id) f
        WHERE f.pendente_distribuicao <> 0
      ) THEN 'Ainda há quantidade sem destino definido.'
      ELSE NULL
    END;
END;
$function$;

REVOKE ALL ON FUNCTION public.sicoob_campaign_closing_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sicoob_campaign_closing_summary(uuid) TO authenticated;
