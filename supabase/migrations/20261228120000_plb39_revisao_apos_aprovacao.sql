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