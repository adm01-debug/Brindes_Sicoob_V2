CREATE OR REPLACE FUNCTION public.distribute_sicoob_order_items(p_order_id uuid, p_destinations jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_actor_id uuid := auth.uid();
  v_order public.sicoob_orders%ROWTYPE;
  v_row jsonb;
  v_over record;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticação obrigatória.';
  END IF;
  IF p_destinations IS NULL OR jsonb_typeof(p_destinations) <> 'array' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Lista de destinos inválida.';
  END IF;

  SELECT * INTO v_order FROM public.sicoob_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido não encontrado.';
  END IF;
  IF v_order.cooperative_id IS NULL
     OR NOT public.sicoob_actor_can_manage_consolidation(v_actor_id, v_order.cooperative_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário sem competência de compra nesta cooperativa.';
  END IF;
  IF NOT public.sicoob_order_distribution_editable_status(v_order.status) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Pedido já em separação/entrega: distribuição não pode mais ser alterada.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_destinations) AS d
    WHERE NOT EXISTS (
      SELECT 1 FROM public.sicoob_order_items oi
      WHERE oi.id = (d->>'order_item_id')::uuid AND oi.order_id = p_order_id
    )
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Todo item distribuído precisa pertencer a este pedido.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_destinations) AS d
    WHERE COALESCE((d->>'quantity')::integer, 0) <= 0
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Quantidade distribuída precisa ser maior que zero.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_destinations) AS d
    JOIN public.postos_atendimento pa ON pa.id = (d->>'pa_id')::uuid
    WHERE pa.is_active IS DISTINCT FROM true
       OR NULLIF(trim(pa.nome), '') IS NULL
       OR NULLIF(trim(pa.endereco), '') IS NULL
       OR NULLIF(trim(pa.cidade), '') IS NULL
       OR NULLIF(trim(pa.uf), '') IS NULL
  ) OR EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_destinations) AS d
    WHERE NOT EXISTS (SELECT 1 FROM public.postos_atendimento pa WHERE pa.id = (d->>'pa_id')::uuid)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Todo destino precisa ser um PA ativo com endereço completo.';
  END IF;

  DELETE FROM public.sicoob_order_item_destinations
   WHERE order_item_id IN (SELECT id FROM public.sicoob_order_items WHERE order_id = p_order_id);

  FOR v_row IN SELECT * FROM jsonb_array_elements(p_destinations)
  LOOP
    INSERT INTO public.sicoob_order_item_destinations (
      order_item_id, pa_id, destination_name, address_snapshot, quantity,
      required_date, restrictions, created_by
    ) VALUES (
      (v_row->>'order_item_id')::uuid,
      (v_row->>'pa_id')::uuid,
      COALESCE(NULLIF(trim(v_row->>'destination_name'), ''), 'Destino sem nome'),
      COALESCE(v_row->'address_snapshot', '{}'::jsonb),
      (v_row->>'quantity')::integer,
      NULLIF(v_row->>'required_date', '')::date,
      NULLIF(trim(COALESCE(v_row->>'restrictions', '')), ''),
      v_actor_id
    );
  END LOOP;

  SELECT oi.id, oi.product_name, oi.quantity AS total, COALESCE(sum(d.quantity), 0) AS distributed
    INTO v_over
    FROM public.sicoob_order_items oi
    LEFT JOIN public.sicoob_order_item_destinations d ON d.order_item_id = oi.id
   WHERE oi.order_id = p_order_id
   GROUP BY oi.id, oi.product_name, oi.quantity
  HAVING COALESCE(sum(d.quantity), 0) > oi.quantity
   LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = format('Item "%s" distribuído além da quantidade do pedido (%s de %s).', v_over.product_name, v_over.distributed, v_over.total);
  END IF;
END;
$function$
