CREATE OR REPLACE FUNCTION public.escalate_sicoob_order_above_board_ceiling(p_order_id uuid, p_expected_status text, p_reason text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor_id uuid := auth.uid();
  v_order public.sicoob_orders%ROWTYPE;
  v_reason text;
  v_request_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário não autenticado.';
  END IF;

  SELECT * INTO v_order
    FROM public.sicoob_orders
   WHERE id = p_order_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido não encontrado.';
  END IF;
  IF v_order.status IS DISTINCT FROM p_expected_status THEN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'O pedido mudou; atualize a página antes de continuar.';
  END IF;
  IF NOT public.sicoob_order_exceeds_board_ceiling(v_order) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'O pedido está dentro do teto da cooperativa.';
  END IF;
  IF NOT public.sicoob_actor_can_request_approval(v_actor_id, v_order.id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário fora do escopo do pedido.';
  END IF;

  v_reason := COALESCE(
    NULLIF(trim(COALESCE(p_reason, '')), ''),
    'Envio automático: valor acima do teto da Diretoria.'
  );
  IF length(v_reason) < 10 THEN
    v_reason := 'Envio automatico para a Diretoria por teto de alcada.';
  END IF;

  -- Fluxo oficial, sem UPDATE direto de status (o guard de transicao exige a
  -- operacao 'request'): pending abre a solicitacao de nivel PA e passa a
  -- waiting_approval; em seguida a escalacao leva a solicitacao a Diretoria.
  IF v_order.status = 'pending' THEN
    v_request_id := public.request_sicoob_order_approval(
      v_order.id, 'pending', v_reason, 0, false
    );
  ELSE
    SELECT id INTO v_request_id
      FROM public.sicoob_approval_requests
     WHERE order_id = v_order.id
       AND status = 'pending'
     ORDER BY created_at DESC
     LIMIT 1
     FOR UPDATE;
    IF v_request_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '23514',
        MESSAGE = 'Pedido em aprovação sem solicitação pendente para escalar.';
    END IF;
  END IF;

  PERFORM public.request_sicoob_order_approval(
    v_order.id, 'waiting_approval', v_reason, 0, true
  );

  RETURN v_request_id;
END;
$function$
