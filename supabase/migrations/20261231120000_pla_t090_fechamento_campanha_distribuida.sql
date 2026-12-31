-- PLA-T090: fechamento de campanha distribuida em varios destinos.
--
-- A campanha (PLB-13) hoje e so uma etiqueta no orcamento: `sicoob_orders.campaign_id`
-- aponta para `sicoob_campaigns` e nada consolida o que foi pedido, distribuido,
-- produzido, entregue e perdido por destino. Com a distribuicao manual (PLB-23), a
-- baixa de producao (PLB-42) e o desfecho financeiro da ocorrencia (SIC-133), os
-- dados existem mas ficam espalhados em seis tabelas diferentes.
--
-- Estas duas funcoes montam o extrato que prova que a campanha fecha: por destino
-- e por item, quanto foi planejado, quanto saiu em avaria/troca/falta, quanto virou
-- credito ou reembolso, e quanto sobrou de saldo a distribuir. Sao leitura derivada:
-- NAO alteram total_amount (congelado depois da confirmacao) e NAO reescrevem baixa.

CREATE OR REPLACE FUNCTION public.sicoob_campaign_distribution_closing(p_campaign_id uuid)
RETURNS TABLE (
  pa_id uuid,
  pa_nome text,
  order_item_id uuid,
  product_name text,
  quantity integer,
  distributed integer,
  in_production integer,
  produced integer,
  rejected integer,
  incident_quantity integer,
  credit_quantity integer,
  refund_quantity integer,
  replacement_quantity integer,
  incident_value numeric,
  credit_value numeric,
  refund_value numeric,
  pendente_distribuicao integer,
  fecha_em_quantidade boolean
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH pedidos AS (
    SELECT o.id, o.cooperative_id
    FROM public.sicoob_orders o
    WHERE o.campaign_id = p_campaign_id
      AND public.user_can_access_cooperativa(o.cooperative_id)
  ),
  itens AS (
    SELECT i.id AS order_item_id, i.order_id, i.product_name, i.quantity
    FROM public.sicoob_order_items i
    JOIN pedidos p ON p.id = i.order_id
  ),
  -- Destino do item: a distribuicao manual quando existe; sem distribuicao, o
  -- proprio PA do pedido e o destino de tudo.
  destino AS (
    SELECT d.order_item_id, d.pa_id, d.quantity
    FROM public.sicoob_order_item_destinations d
    JOIN itens i ON i.order_item_id = d.order_item_id
    UNION ALL
    SELECT i.order_item_id, o.pa_id, i.quantity
    FROM itens i
    JOIN public.sicoob_orders o ON o.id = i.order_id
    WHERE o.pa_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.sicoob_order_item_destinations d
        WHERE d.order_item_id = i.order_item_id
      )
  ),
  lote AS (
    SELECT b.order_item_id,
           sum(CASE WHEN b.status IN ('draft', 'in_production') THEN b.quantidade_planejada ELSE 0 END)::integer AS in_production,
           sum(CASE WHEN b.status IN ('inspected', 'approved') THEN b.quantidade_produzida ELSE 0 END)::integer AS produced,
           sum(CASE WHEN b.status IN ('inspected', 'approved') THEN b.quantidade_rejeitada ELSE 0 END)::integer AS rejected
    FROM public.sicoob_production_batches b
    JOIN itens i ON i.order_item_id = b.order_item_id
    WHERE b.status <> 'cancelled'
    GROUP BY b.order_item_id
  ),
  -- Ocorrencias de perda fisica ou de quantidade entram no extrato por item; a
  -- solucao vem do desfecho (SIC-133), nunca de campo da ocorrencia.
  ocorrencia AS (
    SELECT oc.order_item_id, count(*)::integer AS incident_quantity
    FROM public.sicoob_order_incidents oc
    JOIN itens i ON i.order_item_id = oc.order_item_id
    WHERE oc.categoria IN ('avaria', 'falta', 'troca', 'divergencia')
      AND oc.status <> 'recusada'
    GROUP BY oc.order_item_id
  ),
  desfecho AS (
    SELECT o.order_item_id,
           sum(CASE WHEN o.solucao = 'credito' THEN o.quantidade ELSE 0 END)::integer AS credit_quantity,
           sum(CASE WHEN o.solucao = 'reembolso' THEN o.quantidade ELSE 0 END)::integer AS refund_quantity,
           sum(CASE WHEN o.solucao = 'reposicao' THEN o.quantidade ELSE 0 END)::integer AS replacement_quantity,
           sum(o.valor_afetado) AS incident_value,
           sum(CASE WHEN o.solucao = 'credito' THEN o.valor_afetado ELSE 0 END) AS credit_value,
           sum(CASE WHEN o.solucao = 'reembolso' THEN o.valor_afetado ELSE 0 END) AS refund_value
    FROM public.sicoob_order_item_incident_outcomes o
    JOIN itens i ON i.order_item_id = o.order_item_id
    WHERE o.ativo
    GROUP BY o.order_item_id
  ),
  por_destino AS (
    SELECT
      d.pa_id,
      i.order_item_id,
      sum(d.quantity)::integer AS distributed
    FROM destino d
    JOIN itens i ON i.order_item_id = d.order_item_id
    GROUP BY d.pa_id, i.order_item_id
  )
  SELECT
    pd.pa_id,
    pa.nome AS pa_nome,
    i.order_item_id,
    i.product_name,
    i.quantity,
    pd.distributed,
    COALESCE(l.in_production, 0) AS in_production,
    COALESCE(l.produced, 0) AS produced,
    COALESCE(l.rejected, 0) AS rejected,
    COALESCE(oc.incident_quantity, 0) AS incident_quantity,
    COALESCE(df.credit_quantity, 0) AS credit_quantity,
    COALESCE(df.refund_quantity, 0) AS refund_quantity,
    COALESCE(df.replacement_quantity, 0) AS replacement_quantity,
    COALESCE(df.incident_value, 0) AS incident_value,
    COALESCE(df.credit_value, 0) AS credit_value,
    COALESCE(df.refund_value, 0) AS refund_value,
    (i.quantity - pd.distributed)::integer AS pendente_distribuicao,
    -- Fecha em quantidade quando tudo foi distribuido e nada ficou em producao
    -- sem inspecao; perda coberta por credito/reembolso/reposicao nao deixa saldo.
    (i.quantity - pd.distributed = 0 AND COALESCE(l.in_production, 0) = 0) AS fecha_em_quantidade
  FROM itens i
  LEFT JOIN por_destino pd ON pd.order_item_id = i.order_item_id
  LEFT JOIN public.postos_atendimento pa ON pa.id = pd.pa_id
  LEFT JOIN lote l ON l.order_item_id = i.order_item_id
  LEFT JOIN ocorrencia oc ON oc.order_item_id = i.order_item_id
  LEFT JOIN desfecho df ON df.order_item_id = i.order_item_id
  ORDER BY pa.nome NULLS FIRST, i.product_name;
$$;

COMMENT ON FUNCTION public.sicoob_campaign_distribution_closing(uuid) IS
  'PLA-T090: extrato de fechamento da campanha distribuida — por destino e item, planejado, distribuido, em producao, perdido e valor creditado/reembolsado.';

-- Resumo da campanha: uma linha, para o cabecalho fechar o total. Soma em cima do
-- extrato inteiro (um item pode ter varios destinos) e nao agrega uuid em lugar
-- nenhum. `valor_planejado` vem do pedido, nao da linha da campanha.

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
  v_pendente boolean;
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
    count(*) FILTER (WHERE NOT f.fecha_em_quantidade)::integer,
    COALESCE(bool_or(f.pendente_distribuicao <> 0), false)
  INTO v_destinos, v_itens, v_perdido, v_creditado, v_reembolsado, v_abertos, v_pendente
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
    (v_status IN ('ativa', 'rascunho') AND NOT v_pendente),
    CASE
      WHEN v_status IN ('encerrada', 'cancelada') THEN 'Campanha já encerrada ou cancelada.'
      WHEN v_pendente THEN 'Ainda há quantidade sem destino definido.'
      ELSE NULL
    END;
END;
$function$;

REVOKE ALL ON FUNCTION public.sicoob_campaign_distribution_closing(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sicoob_campaign_closing_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sicoob_campaign_distribution_closing(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sicoob_campaign_closing_summary(uuid) TO authenticated;
