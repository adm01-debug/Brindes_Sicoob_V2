CREATE OR REPLACE FUNCTION public.dispatch_sicoob_quote_consolidation(p_consolidation_id uuid, p_dispatch boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_group public.quote_consolidations%ROWTYPE;
  v_prev_sub text := COALESCE(current_setting('request.jwt.claim.sub', true), '');
  v_prev_claims text := COALESCE(current_setting('request.jwt.claims', true), '');
  v_quote record;
  v_order_id uuid;
  v_order_number text;
  v_orders jsonb := '[]'::jsonb;
  v_failed jsonb := '[]'::jsonb;
  v_expected integer;
  v_reason text;
BEGIN
  IF v_actor IS NULL OR p_consolidation_id IS NULL THEN
    RAISE EXCEPTION 'Usuário autenticado e consolidação são obrigatórios.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_group
    FROM public.quote_consolidations
   WHERE id = p_consolidation_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Consolidação não encontrada.' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.sicoob_actor_can_manage_consolidation(v_actor, v_group.singular_id) THEN
    RAISE EXCEPTION 'Usuário fora da alçada da Singular.' USING ERRCODE = '42501';
  END IF;
  IF v_group.status NOT IN ('pending', 'aguardando_destinos') THEN
    RAISE EXCEPTION 'A consolidação já foi desdobrada ou encerrada.' USING ERRCODE = '23514';
  END IF;

  SELECT count(*) INTO v_expected
    FROM public.quotes
   WHERE consolidation_id = p_consolidation_id
     AND singular_id IS NOT DISTINCT FROM v_group.singular_id;
  IF v_expected = 0 THEN
    RAISE EXCEPTION 'A consolidação não possui orçamentos.' USING ERRCODE = '23514';
  END IF;

  FOR v_quote IN
    SELECT id, quote_number, status, seller_id
      FROM public.quotes
     WHERE consolidation_id = p_consolidation_id
       AND singular_id IS NOT DISTINCT FROM v_group.singular_id
     ORDER BY quote_number NULLS LAST, id
  LOOP
    v_order_id := NULL;
    v_order_number := NULL;
    BEGIN
      IF v_quote.seller_id IS NULL THEN
        RAISE EXCEPTION 'Orçamento sem vendedor responsável.' USING ERRCODE = '23514';
      END IF;
      -- Identidade do vendedor só durante a conversão deste orçamento.
      PERFORM set_config('request.jwt.claim.sub', v_quote.seller_id::text, true);
      PERFORM set_config(
        'request.jwt.claims',
        jsonb_build_object('sub', v_quote.seller_id::text, 'role', 'authenticated')::text,
        true
      );
      SELECT c.id, c.order_number
        INTO v_order_id, v_order_number
        FROM public.convert_quote_to_sicoob_order(v_quote.id) AS c
       LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
      v_failed := v_failed || jsonb_build_object(
        'quote_id', v_quote.id,
        'quote_number', v_quote.quote_number,
        'error', SQLERRM
      );
    END;
    -- Volta ao gestor antes de qualquer outra coisa (inclusive após falha, caso
    -- o subbloco acima tenha sido revertido junto com os set_config locais).
    PERFORM set_config('request.jwt.claim.sub', v_prev_sub, true);
    PERFORM set_config('request.jwt.claims', v_prev_claims, true);

    IF v_order_id IS NOT NULL THEN
      v_orders := v_orders || jsonb_build_object(
        'order_id', v_order_id,
        'order_number', v_order_number,
        'quote_number', v_quote.quote_number
      );
    END IF;
  END LOOP;

  IF jsonb_array_length(v_orders) = 0 THEN
    RAISE EXCEPTION 'Nenhum orçamento pôde ser convertido em pedido.' USING ERRCODE = '23514';
  END IF;

  IF jsonb_array_length(v_failed) > 0 THEN
    v_reason := jsonb_array_length(v_failed)::text
      || ' orçamento(s) não puderam ser convertidos; corrija e gere de novo.';
  ELSIF NOT p_dispatch THEN
    v_reason := 'Pedidos gerados sem fechar a consolidação; feche quando os destinos de entrega estiverem definidos.';
  END IF;

  IF v_reason IS NOT NULL THEN
    UPDATE public.quote_consolidations
       SET status = 'aguardando_destinos', updated_at = clock_timestamp()
     WHERE id = p_consolidation_id;
    RETURN jsonb_build_object(
      'status', 'aguardando_destinos',
      'reason', v_reason,
      'orders', v_orders,
      'failed', v_failed
    );
  END IF;

  UPDATE public.quote_consolidations
     SET status = 'consolidated', updated_at = clock_timestamp()
   WHERE id = p_consolidation_id;

  RETURN jsonb_build_object(
    'status', 'consolidated',
    'orders', v_orders,
    'failed', v_failed
  );
END;
$function$
