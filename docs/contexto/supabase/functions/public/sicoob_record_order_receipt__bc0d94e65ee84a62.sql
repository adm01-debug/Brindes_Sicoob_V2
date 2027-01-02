CREATE OR REPLACE FUNCTION public.sicoob_record_order_receipt(p_order_id uuid, p_idempotency_key uuid, p_document_id uuid, p_items jsonb, p_notes text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor_id uuid := auth.uid();
  v_notes text := NULLIF(btrim(p_notes), '');
  v_order public.sicoob_orders%ROWTYPE;
  v_document public.sicoob_document_registry%ROWTYPE;
  v_existing public.sicoob_order_receipts%ROWTYPE;
  v_item public.sicoob_order_items%ROWTYPE;
  v_line record;
  v_receipt_id uuid := gen_random_uuid();
  v_accounted bigint;
  v_divergent boolean := false;
  v_damaged_incident uuid;
  v_missing_incident uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria.';
  END IF;
  IF p_order_id IS NULL OR p_idempotency_key IS NULL OR p_document_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Pedido, chave de envio e comprovante sao obrigatorios.';
  END IF;
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Informe ao menos um item conferido.';
  END IF;
  IF char_length(v_notes) > 2000 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Observacao deve ter no maximo 2000 caracteres.';
  END IF;
  IF NOT public.sicoob_actor_can_manage_fulfillment(v_actor_id, p_order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sem permissao para conferir este pedido.';
  END IF;

  -- A trava no pedido serializa conferencias simultaneas: a soma por item abaixo
  -- nao pode ser lida duas vezes antes de gravar.
  SELECT * INTO v_order FROM public.sicoob_orders WHERE id = p_order_id FOR UPDATE;

  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_items)
      AS line(order_item_id uuid, received integer, damaged integer, missing integer)
     WHERE line.order_item_id IS NULL
        OR COALESCE(line.received, 0) < 0
        OR COALESCE(line.damaged, 0) < 0
        OR COALESCE(line.missing, 0) < 0
        OR COALESCE(line.received, 0)::bigint + COALESCE(line.damaged, 0) + COALESCE(line.missing, 0) = 0
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Cada item conferido precisa de quantidades positivas.';
  END IF;
  IF (
    SELECT count(*) <> count(DISTINCT line.order_item_id)
      FROM jsonb_to_recordset(p_items) AS line(order_item_id uuid)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Item repetido na conferencia.';
  END IF;

  -- Reenvio do mesmo formulario (resposta perdida) devolve o registro gravado.
  SELECT * INTO v_existing FROM public.sicoob_order_receipts WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.order_id IS DISTINCT FROM p_order_id
       OR v_existing.document_id IS DISTINCT FROM p_document_id
       OR v_existing.received_by IS DISTINCT FROM v_actor_id
       OR v_existing.notes IS DISTINCT FROM v_notes
       OR (
         SELECT jsonb_agg(jsonb_build_array(item.order_item_id, item.received_quantity, item.damaged_quantity, item.missing_quantity) ORDER BY item.order_item_id)
           FROM public.sicoob_order_receipt_items item WHERE item.receipt_id = v_existing.id
       ) IS DISTINCT FROM (
         SELECT jsonb_agg(jsonb_build_array(line.order_item_id, COALESCE(line.received, 0), COALESCE(line.damaged, 0), COALESCE(line.missing, 0)) ORDER BY line.order_item_id)
           FROM jsonb_to_recordset(p_items) AS line(order_item_id uuid, received integer, damaged integer, missing integer)
       ) THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A chave de envio ja foi usada em outra conferencia.';
    END IF;
    RETURN v_existing.id;
  END IF;

  IF v_order.consolidation_id IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Pedido em lote consolidado: a conferencia e feita no lote.';
  END IF;
  IF v_order.status NOT IN ('in_transit', 'logistic', 'delivered', 'completed') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A conferencia so e permitida depois do envio do pedido.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_items) AS line(damaged integer, missing integer)
     WHERE COALESCE(line.damaged, 0) > 0 OR COALESCE(line.missing, 0) > 0
  ) INTO v_divergent;
  IF v_divergent AND char_length(COALESCE(v_notes, '')) < 10 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Descreva a divergencia com ao menos 10 caracteres.';
  END IF;

  SELECT * INTO v_document FROM public.sicoob_document_registry
   WHERE id = p_document_id AND order_id = p_order_id AND uploaded_by = v_actor_id
     AND status = 'clean' AND purpose = 'delivery_proof'
   FOR UPDATE;
  -- O registro de documentos guarda o destino e o id do registro que usou o
  -- arquivo. Um comprovante ja usado em OUTRO pedido nao serve aqui: sem esta
  -- checagem, a conferencia do pedido B aceitaria o comprovante do pedido A.
  IF FOUND AND v_document.linked_record_id IS NOT NULL
     AND (v_document.linked_entity IS DISTINCT FROM 'order_receipt'
          OR NOT EXISTS (
            SELECT 1 FROM public.sicoob_order_receipts receipt
             WHERE receipt.id = v_document.linked_record_id AND receipt.order_id = p_order_id
          )) THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Comprovante sem inspecao limpa ou ja utilizado.';
  END IF;
  -- O reenvio da mesma conferencia ja voltou pela chave de envio; aqui so passa o
  -- arquivo livre ou o que esta ligado ao proprio comprovante daquela chave.
  IF FOUND AND v_document.linked_record_id IS NOT NULL
     AND (
       SELECT COALESCE(receipt.order_id, v_document.order_id) FROM public.sicoob_order_receipts receipt
        WHERE receipt.id = v_document.linked_record_id
     ) = p_order_id
     AND NOT EXISTS (
       SELECT 1 FROM public.sicoob_order_receipts receipt
        WHERE receipt.id = v_document.linked_record_id
          AND receipt.idempotency_key = p_idempotency_key
     ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Comprovante sem inspecao limpa ou ja utilizado.';
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Comprovante sem inspecao limpa ou ja utilizado.';
  END IF;

  INSERT INTO public.sicoob_order_receipts (id, order_id, idempotency_key, document_id, proof_path, notes, received_by)
  VALUES (v_receipt_id, p_order_id, p_idempotency_key, p_document_id, v_document.final_path, v_notes, v_actor_id);

  -- A conferencia da conferencia: so marca o arquivo se ele continua livre. Se
  -- dois pedidos tentarem o mesmo comprovante ao mesmo tempo, o segundo volta com
  -- 23514 em vez de roubar o arquivo.
  UPDATE public.sicoob_document_registry
     SET linked_at = clock_timestamp(), linked_entity = 'order_receipt', linked_record_id = v_receipt_id
   WHERE id = p_document_id
     AND (linked_record_id IS NULL OR linked_record_id = v_receipt_id);
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Comprovante ja usado: escolha um arquivo deste pedido ainda nao conferido.';
  END IF;

  FOR v_line IN
    SELECT line.order_item_id,
           COALESCE(line.received, 0) AS received,
           COALESCE(line.damaged, 0) AS damaged,
           COALESCE(line.missing, 0) AS missing
      FROM jsonb_to_recordset(p_items) AS line(order_item_id uuid, received integer, damaged integer, missing integer)
     ORDER BY line.order_item_id
  LOOP
    SELECT * INTO v_item FROM public.sicoob_order_items
     WHERE id = v_line.order_item_id AND order_id = p_order_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Item nao pertence a este pedido.';
    END IF;

    SELECT COALESCE(sum(received_quantity::bigint + damaged_quantity + missing_quantity), 0) INTO v_accounted
      FROM public.sicoob_order_receipt_items WHERE order_item_id = v_item.id;
    IF v_accounted + v_line.received + v_line.damaged + v_line.missing > v_item.quantity THEN
      RAISE EXCEPTION USING ERRCODE = '23514',
        MESSAGE = format('"%s": %s de %s unidade(s) ja conferida(s); a soma passa do pedido.',
                         v_item.product_name, v_accounted, v_item.quantity);
    END IF;

    v_damaged_incident := NULL;
    v_missing_incident := NULL;
    IF v_line.damaged > 0 THEN
      SELECT id INTO v_damaged_incident FROM public.sicoob_open_order_incident(
        p_order_id, 'avaria',
        left(format('Conferencia de recebimento: %s unidade(s) avariada(s) de "%s". %s',
                    v_line.damaged, v_item.product_name, v_notes), 4000),
        v_item.id);
    END IF;
    IF v_line.missing > 0 THEN
      SELECT id INTO v_missing_incident FROM public.sicoob_open_order_incident(
        p_order_id, 'falta',
        left(format('Conferencia de recebimento: %s unidade(s) faltante(s) de "%s". %s',
                    v_line.missing, v_item.product_name, v_notes), 4000),
        v_item.id);
    END IF;

    INSERT INTO public.sicoob_order_receipt_items (
      receipt_id, order_id, order_item_id, received_quantity, damaged_quantity, missing_quantity,
      damaged_incident_id, missing_incident_id
    ) VALUES (
      v_receipt_id, p_order_id, v_item.id, v_line.received, v_line.damaged, v_line.missing,
      v_damaged_incident, v_missing_incident
    );
  END LOOP;

  RETURN v_receipt_id;
END;
$function$
