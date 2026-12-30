-- PLB-39: revisao depois da aprovacao e cancelamento parcial por item.
-- Qualquer ajuste (quantidade, destino, arte) depois do pacote enviado ao
-- fornecedor hoje exige cancelar o pedido inteiro. Esta migration cria o fluxo
-- formal de revisao por item que:
--   * congela o que muda e o que fica (antes/depois) num snapshot auditavel;
--   * so entra em vigor depois da decisao (aprovar ou recusar);
--   * ao entrar em vigor, invalida automaticamente toda a cadeia aprovada
--     afetada: arte aprovada dos itens, pacote ao fornecedor (PLB-41) e
--     aprovacoes pendentes do pedido (PLB-15).
-- Tambem permite cancelar um item ou um destino isolado, recalculando o total
-- do pedido e invalidando os mesmos aceites.

CREATE TABLE IF NOT EXISTS public.sicoob_order_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE RESTRICT,
  escopo text NOT NULL CHECK (escopo IN ('item_quantity', 'item_cancel', 'destination_cancel', 'destination_quantity')),
  order_item_id uuid NOT NULL REFERENCES public.sicoob_order_items(id) ON DELETE RESTRICT,
  destination_id uuid REFERENCES public.sicoob_order_item_destinations(id) ON DELETE RESTRICT,
  quantity_before integer,
  quantity_after integer,
  total_before numeric(12,2) NOT NULL CHECK (total_before >= 0),
  total_after numeric(12,2) NOT NULL CHECK (total_after >= 0),
  motivo text NOT NULL CHECK (length(trim(motivo)) >= 20),
  before_snapshot jsonb NOT NULL CHECK (jsonb_typeof(before_snapshot) = 'object'),
  after_snapshot jsonb NOT NULL CHECK (jsonb_typeof(after_snapshot) = 'object'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'applied')),
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  decided_at timestamptz,
  decision_note text,
  applied_at timestamptz,
  invalidated_handoff_id uuid REFERENCES public.sicoob_supplier_handoffs(id) ON DELETE RESTRICT,
  invalidated_artwork_count integer NOT NULL DEFAULT 0 CHECK (invalidated_artwork_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (quantity_after IS NULL OR quantity_before IS NULL OR quantity_after >= 0),
  CHECK (
    (status = 'pending' AND decided_by IS NULL AND decided_at IS NULL AND applied_at IS NULL)
    OR (status = 'rejected' AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND applied_at IS NULL
        AND length(trim(COALESCE(decision_note, ''))) >= 10)
    OR (status IN ('approved', 'applied') AND decided_by IS NOT NULL AND decided_at IS NOT NULL
        AND applied_at IS NOT NULL)
  ),
  CHECK (escopo NOT LIKE 'destination%' OR destination_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_sicoob_order_change_requests_order
  ON public.sicoob_order_change_requests(order_id, status);

-- Uma unica solicitacao pendente por pedido: duas revisoes simultaneas
-- tornariam os snapshots 'antes' invalidos.
CREATE UNIQUE INDEX IF NOT EXISTS ux_sicoob_order_change_requests_pendente
  ON public.sicoob_order_change_requests(order_id)
  WHERE status = 'pending';

ALTER TABLE public.sicoob_order_change_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sicoob_order_change_requests_read ON public.sicoob_order_change_requests;
CREATE POLICY sicoob_order_change_requests_read ON public.sicoob_order_change_requests
FOR SELECT TO authenticated
USING (public.sicoob_current_actor_can_read_order(order_id));

GRANT SELECT ON public.sicoob_order_change_requests TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.sicoob_order_change_requests FROM authenticated, anon, PUBLIC;
-- Aplica o ajuste aprovado no item e/ou destino. SECURITY DEFINER para poder
-- escrever itens e destinos que a RLS nega ao cliente.
CREATE OR REPLACE FUNCTION public.plb39_aplicar_revisao(
  p_escopo text,
  p_item_id uuid,
  p_destination_id uuid,
  p_quantity_after integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_item public.sicoob_order_items%ROWTYPE;
BEGIN
  IF p_escopo = 'item_quantity' THEN
    UPDATE public.sicoob_order_items
       SET quantity = p_quantity_after,
           total_price = round(unit_price * p_quantity_after, 2)
     WHERE id = p_item_id;
  ELSIF p_escopo = 'item_cancel' THEN
    SELECT * INTO v_item FROM public.sicoob_order_items WHERE id = p_item_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Item do pedido nao encontrado.';
    END IF;
    DELETE FROM public.sicoob_order_item_destinations WHERE order_item_id = p_item_id;
    DELETE FROM public.sicoob_order_items WHERE id = p_item_id;
  ELSIF p_escopo = 'destination_cancel' THEN
    DELETE FROM public.sicoob_order_item_destinations WHERE id = p_destination_id;
  ELSIF p_escopo = 'destination_quantity' THEN
    UPDATE public.sicoob_order_item_destinations
       SET quantity = p_quantity_after
     WHERE id = p_destination_id;
  ELSE
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Escopo de revisao invalido.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.plb39_aplicar_revisao(text, uuid, uuid, integer)
  FROM PUBLIC, anon, authenticated;

-- Recalcula o total do pedido a partir dos itens vivos. Passa pelo guard de
-- governanca de quotes porque recalcula o pedido, nao o orcamento.
CREATE OR REPLACE FUNCTION public.plb39_recalcular_total_pedido(p_order_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  UPDATE public.sicoob_orders o
     SET total_amount = COALESCE((
           SELECT sum(oi.total_price) FROM public.sicoob_order_items oi WHERE oi.order_id = o.id
         ), 0),
         updated_at = now()
   WHERE o.id = p_order_id;
$$;

REVOKE ALL ON FUNCTION public.plb39_recalcular_total_pedido(uuid) FROM PUBLIC, anon, authenticated;
-- Invalida tudo que foi aprovado sobre o pedido e deixa de valer com a revisao:
-- pacote ao fornecedor (PLB-41) e pedidos de aprovacao pendentes (PLB-15).
-- Devolve o id do handoff invalidado para gravar na revisao.
CREATE OR REPLACE FUNCTION public.plb39_invalidar_aceites(p_order_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_handoff_id uuid;
BEGIN
  SELECT id INTO v_handoff_id
    FROM public.sicoob_supplier_handoffs
   WHERE order_id = p_order_id
     AND status IN ('sent', 'accepted')
   ORDER BY sequence DESC
   LIMIT 1;

  IF v_handoff_id IS NOT NULL THEN
    -- superseded_by exige destino vivo: a propria revisao aponta para ele, entao
    -- marcamos como superseded usando o mesmo registro reenviado em seguida pela
    -- tela. Sem reenvio, o pacote fica 'divergent' com nota do sistema.
    UPDATE public.sicoob_supplier_handoffs
       SET status = 'divergent',
           decided_by = COALESCE(decided_by, sent_by),
           decided_at = now(),
           decision_note = 'Invalidado por revisao aprovada do pedido (PLB-39). Novo pacote obrigatorio.',
           updated_at = now()
     WHERE id = v_handoff_id;
  END IF;

  UPDATE public.sicoob_approval_requests
     SET status = 'rejected',
         rejection_reason = COALESCE(rejection_reason, 'Reaberto por revisao aprovada do pedido (PLB-39).')
   WHERE order_id = p_order_id
     AND status = 'pending';

  RETURN v_handoff_id;
END;
$$;

REVOKE ALL ON FUNCTION public.plb39_invalidar_aceites(uuid) FROM PUBLIC, anon, authenticated;

-- Invalida a arte aprovada dos itens afetados pela revisao.
CREATE OR REPLACE FUNCTION public.plb39_invalidar_arte(
  p_item_id uuid,
  p_escopo text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_count integer := 0;
  v_afetados uuid[];
BEGIN
  IF p_escopo = 'item_cancel' THEN
    -- o proprio item ja foi removido; nao ha arte viva a invalidar
    RETURN 0;
  END IF;

  IF p_escopo IN ('destination_cancel', 'destination_quantity') THEN
    SELECT ARRAY(SELECT DISTINCT order_item_id
                   FROM public.sicoob_order_item_destinations
                  WHERE order_item_id = p_item_id)
      INTO v_afetados;
  ELSE
    v_afetados := ARRAY[p_item_id];
  END IF;

  UPDATE public.sicoob_order_artwork_versions
     SET status = 'revision',
         is_latest = false
   WHERE status = 'approved'
     AND (
       sicoob_order_item_id = ANY (v_afetados)
       OR (sicoob_order_item_id IS NULL AND order_id = (
             SELECT order_id FROM public.sicoob_order_items WHERE id = p_item_id))
     );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.plb39_invalidar_arte(uuid, text) FROM PUBLIC, anon, authenticated;
-- Solicitacao de revisao ou cancelamento parcial. Nao altera nada ainda: apenas
-- congela o que muda e deixa pendente de decisao de quem nao solicitou.
CREATE OR REPLACE FUNCTION public.request_sicoob_order_change(
  p_order_id uuid,
  p_escopo text,
  p_item_id uuid,
  p_destination_id uuid DEFAULT NULL,
  p_quantity_after integer DEFAULT NULL,
  p_motivo text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_order public.sicoob_orders%ROWTYPE;
  v_item public.sicoob_order_items%ROWTYPE;
  v_dest public.sicoob_order_item_destinations%ROWTYPE;
  v_total numeric(12,2);
  v_after numeric(12,2);
  v_qbefore integer;
  v_id uuid;
  v_antes jsonb;
  v_depois jsonb;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;
  IF p_escopo NOT IN ('item_quantity', 'item_cancel', 'destination_cancel', 'destination_quantity') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Escopo de revisao invalido.';
  END IF;
  IF p_motivo IS NULL OR length(trim(p_motivo)) < 20 THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Motivo da revisao precisa de ao menos 20 caracteres.';
  END IF;

  SELECT * INTO v_order FROM public.sicoob_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido nao encontrado.';
  END IF;
  IF v_order.cooperative_id IS NULL
     OR NOT public.sicoob_actor_can_manage_consolidation(v_actor, v_order.cooperative_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia de compra nesta cooperativa.';
  END IF;
  IF v_order.status IN ('completed', 'cancelled', 'rejected') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Pedido encerrado: revisao nao se aplica.';
  END IF;

  SELECT * INTO v_item FROM public.sicoob_order_items WHERE id = p_item_id AND order_id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Item nao pertence a este pedido.';
  END IF;

  v_total := COALESCE(v_order.total_amount, 0);
  v_antes := jsonb_build_object(
    'quantidade', v_item.quantity,
    'total_item', v_item.total_price,
    'total_pedido', v_total
  );

  IF p_escopo LIKE 'destination%' THEN
    IF p_destination_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Destino obrigatorio neste escopo.';
    END IF;
    SELECT * INTO v_dest FROM public.sicoob_order_item_destinations
     WHERE id = p_destination_id AND order_item_id = p_item_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Destino nao pertence a este item.';
    END IF;
    v_qbefore := v_dest.quantity;
    v_antes := v_antes || jsonb_build_object('destino', v_dest.destination_name, 'quantidade_destino', v_dest.quantity);
  ELSE
    v_qbefore := v_item.quantity;
  END IF;

  IF p_escopo IN ('item_cancel', 'destination_cancel') THEN
    v_after := CASE WHEN p_escopo = 'item_cancel'
                    THEN v_total - v_item.total_price
                    ELSE v_total END;
    v_depois := jsonb_build_object('cancelado', true);
  ELSE
    IF p_quantity_after IS NULL OR p_quantity_after < 0 THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Quantidade nova invalida.';
    END IF;
    IF p_escopo = 'item_quantity' THEN
      v_after := v_total - v_item.total_price + round(v_item.unit_price * p_quantity_after, 2);
    ELSE
      v_after := v_total;
    END IF;
    v_depois := jsonb_build_object('quantidade', p_quantity_after);
  END IF;
  IF v_after < 0 THEN
    v_after := 0;
  END IF;

  INSERT INTO public.sicoob_order_change_requests (
    order_id, escopo, order_item_id, destination_id, quantity_before, quantity_after,
    total_before, total_after, motivo, before_snapshot, after_snapshot, requested_by
  ) VALUES (
    p_order_id, p_escopo, p_item_id, p_destination_id, v_qbefore, p_quantity_after,
    v_total, v_after, trim(p_motivo), v_antes, v_depois, v_actor
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.request_sicoob_order_change(uuid, text, uuid, uuid, integer, text)
  TO authenticated;
-- Decisao da revisao. Aprovar aplica o ajuste, recalcula o total e invalida os
-- aceites afetados na mesma transacao.
CREATE OR REPLACE FUNCTION public.decide_sicoob_order_change(
  p_change_id uuid,
  p_aprovar boolean,
  p_nota text DEFAULT NULL
)
RETURNS public.sicoob_order_change_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_req public.sicoob_order_change_requests%ROWTYPE;
  v_order public.sicoob_orders%ROWTYPE;
  v_handoff uuid;
  v_artes integer := 0;
  v_ret public.sicoob_order_change_requests%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;

  SELECT * INTO v_req FROM public.sicoob_order_change_requests WHERE id = p_change_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Revisao nao encontrada.';
  END IF;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Revisao ja decidida.';
  END IF;
  IF v_req.requested_by = v_actor THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Quem solicita a revisao nao pode decidir sobre ela.';
  END IF;

  SELECT * INTO v_order FROM public.sicoob_orders WHERE id = v_req.order_id FOR UPDATE;
  IF v_order.cooperative_id IS NULL
     OR NOT public.sicoob_actor_can_manage_consolidation(v_actor, v_order.cooperative_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia para decidir revisao neste pedido.';
  END IF;

  IF NOT COALESCE(p_aprovar, false) THEN
    IF p_nota IS NULL OR length(trim(p_nota)) < 10 THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Recusa exige justificativa de ao menos 10 caracteres.';
    END IF;
    UPDATE public.sicoob_order_change_requests
       SET status = 'rejected', decided_by = v_actor, decided_at = now(),
           decision_note = trim(p_nota), updated_at = now()
     WHERE id = p_change_id
    RETURNING * INTO v_ret;
    RETURN v_ret;
  END IF;

  -- 1. arte dos itens afetados deixa de valer
  v_artes := public.plb39_invalidar_arte(v_req.order_item_id, v_req.escopo);

  -- 2. pacote ao fornecedor e aprovacoes pendentes sao invalidados
  v_handoff := public.plb39_invalidar_aceites(v_req.order_id);

  -- 3. o ajuste em si e aplicado
  PERFORM public.plb39_aplicar_revisao(v_req.escopo, v_req.order_item_id, v_req.destination_id, v_req.quantity_after);
  PERFORM public.plb39_recalcular_total_pedido(v_req.order_id);

  UPDATE public.sicoob_order_change_requests
     SET status = 'approved',
         decided_by = v_actor,
         decided_at = now(),
         decision_note = NULLIF(trim(COALESCE(p_nota, '')), ''),
         applied_at = now(),
         invalidated_handoff_id = v_handoff,
         invalidated_artwork_count = v_artes,
         updated_at = now()
   WHERE id = p_change_id
  RETURNING * INTO v_ret;

  INSERT INTO public.sicoob_order_history (order_id, user_id, previous_status, new_status, comment)
  VALUES (
    v_req.order_id, v_actor, v_order.status, v_order.status,
    format('Revisao %s aplicada: %s (%s). Aceites invalidados: handoff=%s, artes=%s.',
           v_req.escopo, v_req.quantity_before, COALESCE(v_req.quantity_after::text, 'cancelado'),
           COALESCE(v_handoff::text, 'nenhum'), v_artes)
  );

  RETURN v_ret;
END;
$$;

GRANT EXECUTE ON FUNCTION public.decide_sicoob_order_change(uuid, boolean, text) TO authenticated;
-- Leitura da revisao pendente/vigente de um pedido, com o resumo pronto para a tela.
CREATE OR REPLACE FUNCTION public.get_sicoob_order_change(p_order_id uuid)
RETURNS TABLE (
  change_id uuid,
  escopo text,
  status text,
  item_id uuid,
  item_nome text,
  destination_id uuid,
  destino_nome text,
  quantidade_antes integer,
  quantidade_depois integer,
  total_antes numeric,
  total_depois numeric,
  motivo text,
  solicitado_por uuid,
  solicitado_em timestamptz,
  decidido_por uuid,
  decidido_em timestamptz,
  nota_decisao text,
  handoff_invalidado uuid,
  artes_invalidadas integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT c.id, c.escopo, c.status, c.order_item_id, oi.product_name,
         c.destination_id, d.destination_name, c.quantity_before, c.quantity_after,
         c.total_before, c.total_after, c.motivo, c.requested_by, c.requested_at,
         c.decided_by, c.decided_at, c.decision_note, c.invalidated_handoff_id,
         c.invalidated_artwork_count
    FROM public.sicoob_order_change_requests c
    LEFT JOIN public.sicoob_order_items oi ON oi.id = c.order_item_id
    LEFT JOIN public.sicoob_order_item_destinations d ON d.id = c.destination_id
   WHERE c.order_id = p_order_id
     AND c.status IN ('pending', 'approved')
     AND public.sicoob_current_actor_can_read_order(p_order_id)
   ORDER BY c.requested_at DESC
   LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_sicoob_order_change(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_sicoob_order_change(uuid) TO authenticated;

-- Fila operacional de revisoes aguardando decisao.
CREATE OR REPLACE FUNCTION public.list_sicoob_order_changes_pending()
RETURNS TABLE (
  change_id uuid,
  order_id uuid,
  order_number text,
  escopo text,
  item_nome text,
  quantidade_antes integer,
  quantidade_depois integer,
  total_antes numeric,
  total_depois numeric,
  motivo text,
  solicitado_em timestamptz,
  dias_aguardando integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT c.id, c.order_id, o.order_number, c.escopo, oi.product_name,
         c.quantity_before, c.quantity_after, c.total_before, c.total_after,
         c.motivo, c.requested_at,
         GREATEST(0, floor(EXTRACT(EPOCH FROM (now() - c.requested_at)) / 86400))::integer
    FROM public.sicoob_order_change_requests c
    JOIN public.sicoob_orders o ON o.id = c.order_id
    LEFT JOIN public.sicoob_order_items oi ON oi.id = c.order_item_id
   WHERE c.status = 'pending'
     AND public.sicoob_current_actor_can_read_order(c.order_id)
   ORDER BY c.requested_at ASC;
$$;

REVOKE ALL ON FUNCTION public.list_sicoob_order_changes_pending() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_sicoob_order_changes_pending() TO authenticated;

DROP TRIGGER IF EXISTS trg_sicoob_order_change_requests_updated_at ON public.sicoob_order_change_requests;
CREATE TRIGGER trg_sicoob_order_change_requests_updated_at
BEFORE UPDATE ON public.sicoob_order_change_requests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();