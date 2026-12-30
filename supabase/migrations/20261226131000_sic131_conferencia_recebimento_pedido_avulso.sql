-- SIC-131: o pedido avulso (fora de lote consolidado) so mudava de status com a
-- foto de entrega; o PA nao tinha onde registrar que recebeu menos do que pediu.
--
-- Aqui fica a conferencia por item (recebido, avariado, faltante) com
-- comprovante. O comprovante passa pela mesma quarentena do comprovante de
-- entrega (finalidade `delivery_proof`), e cada divergencia abre a ocorrencia
-- ja existente (PLB-27), com protocolo. A conferencia NAO muda o status do
-- pedido. O pedido consolidado continua em `record_sicoob_delivery_receipt`.

ALTER TABLE public.sicoob_document_registry
  DROP CONSTRAINT IF EXISTS sicoob_document_registry_linked_entity_check;
ALTER TABLE public.sicoob_document_registry
  ADD CONSTRAINT sicoob_document_registry_linked_entity_check
  CHECK (linked_entity IS NULL OR linked_entity IN ('invoice','shipment','artwork','order_receipt'));

CREATE TABLE IF NOT EXISTS public.sicoob_order_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE RESTRICT,
  idempotency_key uuid NOT NULL UNIQUE,
  document_id uuid NOT NULL UNIQUE REFERENCES public.sicoob_document_registry(id) ON DELETE RESTRICT,
  proof_path text NOT NULL,
  notes text CHECK (notes IS NULL OR char_length(notes) <= 2000),
  received_by uuid NOT NULL REFERENCES auth.users(id),
  received_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sicoob_order_receipts_proof_path CHECK (proof_path LIKE order_id::text || '/delivery/%')
);

CREATE INDEX IF NOT EXISTS sicoob_order_receipts_order_idx
  ON public.sicoob_order_receipts (order_id, received_at DESC);
CREATE INDEX IF NOT EXISTS sicoob_order_receipts_received_by_idx
  ON public.sicoob_order_receipts (received_by);

CREATE TABLE IF NOT EXISTS public.sicoob_order_receipt_items (
  receipt_id uuid NOT NULL REFERENCES public.sicoob_order_receipts(id) ON DELETE RESTRICT,
  order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE RESTRICT,
  order_item_id uuid NOT NULL REFERENCES public.sicoob_order_items(id) ON DELETE RESTRICT,
  received_quantity integer NOT NULL DEFAULT 0 CHECK (received_quantity >= 0),
  damaged_quantity integer NOT NULL DEFAULT 0 CHECK (damaged_quantity >= 0),
  missing_quantity integer NOT NULL DEFAULT 0 CHECK (missing_quantity >= 0),
  damaged_incident_id uuid REFERENCES public.sicoob_order_incidents(id) ON DELETE SET NULL,
  missing_incident_id uuid REFERENCES public.sicoob_order_incidents(id) ON DELETE SET NULL,
  PRIMARY KEY (receipt_id, order_item_id),
  CHECK (received_quantity + damaged_quantity + missing_quantity > 0)
);

CREATE INDEX IF NOT EXISTS sicoob_order_receipt_items_order_idx
  ON public.sicoob_order_receipt_items (order_id, order_item_id);
CREATE INDEX IF NOT EXISTS sicoob_order_receipt_items_item_idx
  ON public.sicoob_order_receipt_items (order_item_id);
CREATE INDEX IF NOT EXISTS sicoob_order_receipt_items_damaged_incident_idx
  ON public.sicoob_order_receipt_items (damaged_incident_id);
CREATE INDEX IF NOT EXISTS sicoob_order_receipt_items_missing_incident_idx
  ON public.sicoob_order_receipt_items (missing_incident_id);

ALTER TABLE public.sicoob_order_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sicoob_order_receipt_items ENABLE ROW LEVEL SECURITY;

-- Os privilegios padrao do projeto dao escrita a anon/authenticated em tabela
-- nova: aqui so ha leitura, e a escrita passa pela RPC.
REVOKE ALL ON public.sicoob_order_receipts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sicoob_order_receipt_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.sicoob_order_receipts TO authenticated;
GRANT SELECT ON public.sicoob_order_receipt_items TO authenticated;
GRANT ALL ON public.sicoob_order_receipts TO service_role;
GRANT ALL ON public.sicoob_order_receipt_items TO service_role;

DROP POLICY IF EXISTS sicoob_order_receipts_select ON public.sicoob_order_receipts;
CREATE POLICY sicoob_order_receipts_select ON public.sicoob_order_receipts
  FOR SELECT TO authenticated
  USING (public.sicoob_current_actor_can_read_order(order_id));

DROP POLICY IF EXISTS sicoob_order_receipt_items_select ON public.sicoob_order_receipt_items;
CREATE POLICY sicoob_order_receipt_items_select ON public.sicoob_order_receipt_items
  FOR SELECT TO authenticated
  USING (public.sicoob_current_actor_can_read_order(order_id));

CREATE OR REPLACE FUNCTION public.sicoob_record_order_receipt(
  p_order_id uuid,
  p_idempotency_key uuid,
  p_document_id uuid,
  p_items jsonb,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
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
$function$;

REVOKE ALL ON FUNCTION public.sicoob_record_order_receipt(uuid, uuid, uuid, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_record_order_receipt(uuid, uuid, uuid, jsonb, text) TO authenticated, service_role;

COMMENT ON TABLE public.sicoob_order_receipts IS
  'SIC-131: conferencia de recebimento de pedido avulso, com comprovante inspecionado.';
COMMENT ON TABLE public.sicoob_order_receipt_items IS
  'SIC-131: quantidades recebidas, avariadas e faltantes por item, com a ocorrencia aberta para cada divergencia.';

-- Down (manual): DROP FUNCTION public.sicoob_record_order_receipt(uuid, uuid, uuid, jsonb, text);
-- DROP TABLE public.sicoob_order_receipt_items, public.sicoob_order_receipts; (fazer backup antes)
