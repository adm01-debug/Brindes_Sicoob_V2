-- PLB-27 (correção): reenviar a baixa da MESMA ocorrência para o MESMO item
-- deve corrigir a quantidade já registrada, não somar com ela. A 20261213130000
-- somava todas as baixas ativas do item — inclusive a da própria ocorrência —
-- e por isso uma segunda baixa da mesma ocorrência estourava o limite
-- ("Item já tem 7 de 10 unidade(s) baixada(s)") em vez de atualizar a linha.
--
-- A tabela já tem UNIQUE (incident_id, order_item_id) e o INSERT abaixo já faz
-- ON CONFLICT DO UPDATE; falta apenas a própria ocorrência ficar fora da soma.
-- O restante do corpo é idêntico à versão anterior (mesma ordem de validações,
-- mesmos códigos de erro, mesmos eventos e mesmos grants).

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

REVOKE ALL ON FUNCTION public.sicoob_register_incident_item_outcome(uuid, uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_register_incident_item_outcome(uuid, uuid, integer, text) TO authenticated, service_role;
