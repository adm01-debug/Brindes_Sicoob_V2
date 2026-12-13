CREATE OR REPLACE FUNCTION public.sicoob_open_order_incident(p_order_id uuid, p_categoria text, p_descricao text, p_item_id uuid DEFAULT NULL::uuid, p_evidencias jsonb DEFAULT '[]'::jsonb)
 RETURNS sicoob_order_incidents
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_order public.sicoob_orders%ROWTYPE;
  v_row public.sicoob_order_incidents%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria para abrir ocorrencia.';
  END IF;

  IF NOT public.sicoob_current_actor_can_read_order(p_order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sem acesso a este pedido.';
  END IF;

  SELECT * INTO v_order FROM public.sicoob_orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido nao encontrado.';
  END IF;

  IF v_order.status IN ('draft', 'cancelled') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Pedido em rascunho ou cancelado nao aceita ocorrencia.';
  END IF;

  IF p_categoria NOT IN ('avaria', 'falta', 'troca', 'atraso', 'divergencia') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Categoria de ocorrencia invalida.';
  END IF;

  IF p_item_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.sicoob_order_items WHERE id = p_item_id AND order_id = p_order_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Item nao pertence a este pedido.';
  END IF;

  INSERT INTO public.sicoob_order_incidents (
    order_id, order_item_id, categoria, descricao, evidencias, aberto_por
  ) VALUES (
    p_order_id, p_item_id, p_categoria, btrim(p_descricao), COALESCE(p_evidencias, '[]'::jsonb), auth.uid()
  )
  RETURNING * INTO v_row;

  INSERT INTO public.sicoob_order_incident_events (incident_id, from_status, to_status, note, actor_id)
  VALUES (v_row.id, NULL, v_row.status, 'Ocorrencia aberta', auth.uid());

  RETURN v_row;
END;
$function$
