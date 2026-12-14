-- PLB-27 continuação: a ocorrência resolvia o protocolo no papel, mas o item
-- continuava "entregue" no pedido. O cooperado não tinha como ver que aquele
-- brinde específico foi reposto, creditado ou reembolsado, e a conferência de
-- entrega seguia contando item avariado como item bom.
--
-- Aqui cada item recebe o desfecho da ocorrência. O total do pedido NÃO muda:
-- pedido confirmado já consumiu verba e o gatilho de atomicidade orçamentária
-- (20260911143000) proíbe alterar total_amount depois disso. Por isso a baixa
-- é por item, e o valor afetado fica guardado na própria baixa.

CREATE TABLE IF NOT EXISTS public.sicoob_order_item_incident_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.sicoob_order_incidents(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL REFERENCES public.sicoob_order_items(id) ON DELETE CASCADE,
  solucao text NOT NULL CHECK (solucao IN ('reposicao', 'coleta', 'credito', 'reembolso', 'sem_acao')),
  quantidade integer NOT NULL CHECK (quantidade > 0),
  valor_afetado numeric(12,2) NOT NULL CHECK (valor_afetado >= 0),
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT sicoob_item_incident_outcomes_uma_por_par UNIQUE (incident_id, order_item_id)
);

CREATE INDEX IF NOT EXISTS sicoob_item_incident_outcomes_order_idx
  ON public.sicoob_order_item_incident_outcomes (order_id, order_item_id)
  WHERE ativo;

COMMENT ON TABLE public.sicoob_order_item_incident_outcomes IS
  'PLB-27: desfecho da ocorrencia por item do pedido (reposicao, coleta, credito, reembolso ou sem acao).';
COMMENT ON COLUMN public.sicoob_order_item_incident_outcomes.valor_afetado IS
  'Valor do item proporcional a quantidade afetada. Nao altera sicoob_orders.total_amount: pedido confirmado tem verba consumida e total congelado.';

-- Baixa por item: a ocorrencia aponta o item e diz quanto dele foi afetado.
CREATE OR REPLACE FUNCTION public.sicoob_register_incident_item_outcome(
  p_incident_id uuid,
  p_order_item_id uuid,
  p_quantidade integer,
  p_note text DEFAULT NULL
)
RETURNS public.sicoob_order_item_incident_outcomes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_incident public.sicoob_order_incidents%ROWTYPE;
  v_item public.sicoob_order_items%ROWTYPE;
  v_row public.sicoob_order_item_incident_outcomes%ROWTYPE;
  v_afetado integer;
  v_valor numeric;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria.';
  END IF;

  SELECT * INTO v_incident FROM public.sicoob_order_incidents WHERE id = p_incident_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Ocorrencia nao encontrada.';
  END IF;

  IF NOT public.sicoob_actor_can_manage_fulfillment(auth.uid(), v_incident.order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501',
      MESSAGE = 'Apenas quem cuida do atendimento pode dar baixa por item.';
  END IF;

  IF v_incident.solucao IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023',
      MESSAGE = 'Registre a solucao da ocorrencia antes de dar baixa por item.';
  END IF;

  SELECT * INTO v_item FROM public.sicoob_order_items
   WHERE id = p_order_item_id AND order_id = v_incident.order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Item nao pertence a este pedido.';
  END IF;

  IF p_quantidade IS NULL OR p_quantidade <= 0 OR p_quantidade > v_item.quantity THEN
    RAISE EXCEPTION USING ERRCODE = '22023',
      MESSAGE = format('Quantidade afetada deve ficar entre 1 e %s.', v_item.quantity);
  END IF;

  -- Nao deixa as ocorrencias do item derrubarem mais unidades do que ele tem.
  -- A propria ocorrencia fica de fora: reenviar a baixa corrige a quantidade
  -- dela (ON CONFLICT abaixo) em vez de somar com o valor anterior.
  SELECT COALESCE(sum(quantidade), 0) INTO v_afetado
    FROM public.sicoob_order_item_incident_outcomes
   WHERE order_item_id = p_order_item_id AND ativo AND incident_id <> p_incident_id;
  IF v_afetado + p_quantidade > v_item.quantity THEN
    RAISE EXCEPTION USING ERRCODE = '22023',
      MESSAGE = format('Item ja tem %s de %s unidade(s) baixada(s).', v_afetado, v_item.quantity);
  END IF;

  IF v_incident.order_item_id IS NOT NULL AND v_incident.order_item_id <> p_order_item_id THEN
    RAISE EXCEPTION USING ERRCODE = '22023',
      MESSAGE = 'Ocorrencia registrada para outro item do pedido.';
  END IF;

  v_valor := round(COALESCE(v_item.line_total_amount, 0) / GREATEST(v_item.quantity, 1) * p_quantidade, 2);

  INSERT INTO public.sicoob_order_item_incident_outcomes
    (incident_id, order_id, order_item_id, solucao, quantidade, valor_afetado)
  VALUES
    (p_incident_id, v_incident.order_id, p_order_item_id, v_incident.solucao, p_quantidade, v_valor)
  ON CONFLICT (incident_id, order_item_id) DO UPDATE
    SET quantidade = EXCLUDED.quantidade,
        valor_afetado = EXCLUDED.valor_afetado,
        solucao = EXCLUDED.solucao,
        ativo = true,
        revoked_at = NULL,
        revoked_by = NULL
  RETURNING * INTO v_row;

  INSERT INTO public.sicoob_order_incident_events (incident_id, from_status, to_status, solucao, note, actor_id)
  VALUES (p_incident_id, v_incident.status, v_incident.status, v_incident.solucao,
          format('Baixa de %s unidade(s) em "%s" (%s)', p_quantidade, v_item.product_name,
                 COALESCE(NULLIF(btrim(p_note), ''), v_incident.solucao)),
          auth.uid());

  RETURN v_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sicoob_revoke_incident_item_outcome(p_outcome_id uuid)
RETURNS public.sicoob_order_item_incident_outcomes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row public.sicoob_order_item_incident_outcomes%ROWTYPE;
  v_incident public.sicoob_order_incidents%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria.';
  END IF;

  SELECT * INTO v_row FROM public.sicoob_order_item_incident_outcomes WHERE id = p_outcome_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Baixa nao encontrada.';
  END IF;

  IF NOT public.sicoob_actor_can_manage_fulfillment(auth.uid(), v_row.order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501',
      MESSAGE = 'Apenas quem cuida do atendimento pode estornar baixa.';
  END IF;

  IF NOT v_row.ativo THEN
    RETURN v_row;
  END IF;

  UPDATE public.sicoob_order_item_incident_outcomes
     SET ativo = false, revoked_at = now(), revoked_by = auth.uid()
   WHERE id = p_outcome_id
  RETURNING * INTO v_row;

  SELECT * INTO v_incident FROM public.sicoob_order_incidents WHERE id = v_row.incident_id;

  INSERT INTO public.sicoob_order_incident_events (incident_id, from_status, to_status, solucao, note, actor_id)
  VALUES (v_row.incident_id, v_incident.status, v_incident.status, v_incident.solucao,
          format('Baixa estornada: %s unidade(s)', v_row.quantidade), auth.uid());

  RETURN v_row;
END;
$function$;

ALTER TABLE public.sicoob_order_item_incident_outcomes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sicoob_item_incident_outcomes_select ON public.sicoob_order_item_incident_outcomes;
CREATE POLICY sicoob_item_incident_outcomes_select ON public.sicoob_order_item_incident_outcomes
  FOR SELECT TO authenticated
  USING (public.sicoob_current_actor_can_read_order(order_id));

GRANT SELECT ON public.sicoob_order_item_incident_outcomes TO authenticated;
GRANT ALL ON public.sicoob_order_item_incident_outcomes TO service_role;

REVOKE ALL ON FUNCTION public.sicoob_register_incident_item_outcome(uuid, uuid, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sicoob_revoke_incident_item_outcome(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_register_incident_item_outcome(uuid, uuid, integer, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sicoob_revoke_incident_item_outcome(uuid) TO authenticated, service_role;
