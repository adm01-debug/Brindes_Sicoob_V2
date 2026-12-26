CREATE OR REPLACE FUNCTION public.reorder_sicoob_quote_as_quote_with_art(p_quote_id uuid, p_items jsonb, p_idempotency_key text, p_actor_id uuid, p_request_hash text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_quote_id uuid;
  v_new_item record;
BEGIN
  v_quote_id := public.reorder_sicoob_quote_as_quote(
    p_quote_id, p_items, p_idempotency_key, p_actor_id, p_request_hash
  );
  -- Só herda arte na criação real (não na repetição idempotente: a origem
  -- da recompra é a mesma, então a herança já teria acontecido).
  IF EXISTS (
    SELECT 1 FROM public.quote_history h
     WHERE h.quote_id = v_quote_id AND h.action = 'created'
       AND h.description = 'Recompra criada com nova consulta ao catálogo.'
  ) THEN
    -- Casa por sort_order: é a identidade estável entre a origem e o novo
    -- orçamento. Produto + quantidade não servem (dois itens iguais no mesmo
    -- pedido) e a especificação fica NULL para que a função compare a
    -- personalização realmente gravada em cada item.
    FOR v_new_item IN
      SELECT qi.id, qi.sort_order
        FROM public.quote_items qi
       WHERE qi.quote_id = v_quote_id
    LOOP
      PERFORM public.carry_reorder_approved_art(v_quote_id, v_new_item.id, NULL);
    END LOOP;
  END IF;
  RETURN v_quote_id;
END;
$function$
