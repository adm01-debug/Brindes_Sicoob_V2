-- SIC-046: consolidar orçamentos não produzia pedido nenhum.
--
-- `consolidate_sicoob_quotes` só criava a linha em `quote_consolidations` e
-- carimbava `quotes.consolidation_id`; os orçamentos ficavam em
-- `approved_singular` para sempre e o gestor "consolidava" sem consequência.
--
-- Este fluxo converte os orçamentos em pedidos (`convert_quote_to_sicoob_order`),
-- vincula cada pedido à consolidação via `sicoob_orders.consolidation_id` e
-- finaliza com `dispatch_sicoob_order_consolidation`, que exige destinos de
-- entrega. Sem destinos informados, a consolidação fica em
-- `aguardando_destinos` para que o vazio não passe em silêncio.

ALTER TABLE public.sicoob_orders
  ADD COLUMN IF NOT EXISTS consolidation_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sicoob_orders_consolidation_id_fkey'
  ) THEN
    ALTER TABLE public.sicoob_orders
      ADD CONSTRAINT sicoob_orders_consolidation_id_fkey
      FOREIGN KEY (consolidation_id) REFERENCES public.quote_consolidations(id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_sicoob_orders_consolidation
  ON public.sicoob_orders (consolidation_id)
  WHERE consolidation_id IS NOT NULL;

-- O caminho canônico de conversão é autenticado como o solicitante. O fluxo de
-- consolidação age em nome dele, então assume a mesma identidade apenas
-- dentro desta transação (o terceiro argumento limita o escopo ao COMMIT).
CREATE OR REPLACE FUNCTION public.dispatch_sicoob_quote_consolidation(
  p_consolidation_id uuid,
  p_dispatch boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_group public.quote_consolidations%ROWTYPE;
  v_previous_actor text;
  v_quote record;
  v_order record;
  v_orders jsonb := '[]'::jsonb;
  v_failed jsonb := '[]'::jsonb;
  v_expected integer;
  v_linked integer;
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
   WHERE consolidation_id = p_consolidation_id;
  IF v_expected = 0 THEN
    RAISE EXCEPTION 'A consolidação não possui orçamentos.' USING ERRCODE = '23514';
  END IF;

  v_previous_actor := current_setting('request.jwt.claim.sub', true);
  PERFORM set_config('request.jwt.claim.sub', v_actor::text, true);

  FOR v_quote IN
    SELECT id, quote_number, status
      FROM public.quotes
     WHERE consolidation_id = p_consolidation_id
     ORDER BY quote_number NULLS LAST, id
  LOOP
    IF v_quote.status = 'converted' THEN
      SELECT o.id, o.order_number, o.status, o.consolidation_id
        INTO v_order
        FROM public.sicoob_orders o
       WHERE o.source_quote_id = v_quote.id
       LIMIT 1;
    ELSE
      BEGIN
        SELECT c.id, c.order_number, c.status, NULL::uuid AS consolidation_id
          INTO v_order
          FROM public.convert_quote_to_sicoob_order(v_quote.id) AS c
         LIMIT 1;
      EXCEPTION WHEN OTHERS THEN
        v_failed := v_failed || jsonb_build_object(
          'quote_id', v_quote.id,
          'quote_number', v_quote.quote_number,
          'error', SQLERRM
        );
        CONTINUE;
      END;
    END IF;

    IF v_order.id IS NULL THEN
      CONTINUE;
    END IF;

    INSERT INTO public.sicoob_order_history(order_id, user_id, previous_status, new_status, comment)
    VALUES (
      v_order.id, v_actor, NULL, 'pending',
      'Pedido desdobrado da consolidação ' || p_consolidation_id::text || '.'
    );

    PERFORM set_config('app.sicoob_consolidation_operation', 'create', true);
    UPDATE public.sicoob_orders
       SET consolidation_id = p_consolidation_id
     WHERE id = v_order.id
       AND consolidation_id IS DISTINCT FROM p_consolidation_id;

    v_orders := v_orders || jsonb_build_object(
      'order_id', v_order.id,
      'order_number', v_order.order_number,
      'quote_number', v_quote.quote_number
    );
  END LOOP;

  PERFORM set_config('request.jwt.claim.sub', COALESCE(v_previous_actor, ''), true);

  SELECT count(*) INTO v_linked
    FROM public.sicoob_orders
   WHERE consolidation_id = p_consolidation_id;

  IF v_linked = 0 THEN
    RAISE EXCEPTION 'Nenhum orçamento pôde ser convertido em pedido.' USING ERRCODE = '23514';
  END IF;

  IF p_dispatch THEN
    BEGIN
      PERFORM public.dispatch_sicoob_order_consolidation(p_consolidation_id);
      UPDATE public.quote_consolidations
         SET status = 'consolidated', notes = NULLIF(btrim(COALESCE(notes, '')), ''),
             updated_at = clock_timestamp()
       WHERE id = p_consolidation_id;
    EXCEPTION WHEN OTHERS THEN
      UPDATE public.quote_consolidations
         SET status = 'aguardando_destinos', updated_at = clock_timestamp()
       WHERE id = p_consolidation_id;
      RETURN jsonb_build_object(
        'status', 'aguardando_destinos',
        'reason', SQLERRM,
        'orders', v_orders,
        'failed', v_failed
      );
    END;
  ELSE
    UPDATE public.quote_consolidations
       SET status = 'aguardando_destinos', updated_at = clock_timestamp()
     WHERE id = p_consolidation_id;
  END IF;

  RETURN jsonb_build_object(
    'status', 'consolidated',
    'orders', v_orders,
    'failed', v_failed
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.dispatch_sicoob_quote_consolidation(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dispatch_sicoob_quote_consolidation(uuid, boolean) TO authenticated;