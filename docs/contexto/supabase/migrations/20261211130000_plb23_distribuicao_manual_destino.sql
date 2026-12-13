-- PLB-23/SIC-023 (indice-lacunas): distribuir quantidades de um pedido entre
-- vários destinos (PAs) antes do envio, com saldo a distribuir, data
-- necessária por destino, restrições e importação por planilha. Hoje uma
-- campanha para vários PAs exige um pedido separado por PA ou planilha fora
-- do portal — esta migration cria a divisão manual por item de pedido.

CREATE TABLE IF NOT EXISTS public.sicoob_order_item_destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL REFERENCES public.sicoob_order_items(id) ON DELETE CASCADE,
  pa_id uuid NOT NULL REFERENCES public.postos_atendimento(id) ON DELETE RESTRICT,
  destination_name text NOT NULL CHECK (length(trim(destination_name)) > 0),
  address_snapshot jsonb NOT NULL CHECK (jsonb_typeof(address_snapshot) = 'object'),
  quantity integer NOT NULL CHECK (quantity > 0),
  required_date date,
  restrictions text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sicoob_order_item_destinations_item
  ON public.sicoob_order_item_destinations(order_item_id);
CREATE INDEX IF NOT EXISTS idx_sicoob_order_item_destinations_pa
  ON public.sicoob_order_item_destinations(pa_id);

ALTER TABLE public.sicoob_order_item_destinations ENABLE ROW LEVEL SECURITY;

CREATE POLICY sicoob_order_item_destinations_read ON public.sicoob_order_item_destinations
FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.sicoob_order_items oi
    JOIN public.sicoob_orders o ON o.id = oi.order_id
    WHERE oi.id = order_item_id
  )
);

GRANT SELECT ON public.sicoob_order_item_destinations TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.sicoob_order_item_destinations FROM authenticated, anon, PUBLIC;

-- Estágios em que a distribuição ainda pode ser definida/alterada (antes da
-- separação física do pedido).
CREATE OR REPLACE FUNCTION public.sicoob_order_distribution_editable_status(p_status text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_status IN (
    'draft', 'pending', 'waiting_approval', 'escalated_to_board', 'confirmed',
    'logistic', 'in_production'
  );
$$;

-- Substitui por completo a distribuição manual de destinos de um pedido.
-- p_destinations: array de objetos
--   { order_item_id uuid, pa_id uuid, destination_name text,
--     address_snapshot jsonb, quantity int, required_date date|null,
--     restrictions text|null }
CREATE OR REPLACE FUNCTION public.distribute_sicoob_order_items(
  p_order_id uuid,
  p_destinations jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.distribute_sicoob_order_items(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.distribute_sicoob_order_items(uuid, jsonb) TO authenticated;

-- Saldo de distribuição por item (para a tela montar o indicador de "saldo a
-- distribuir").
CREATE OR REPLACE FUNCTION public.get_sicoob_order_items_distribution_balance(p_order_id uuid)
RETURNS TABLE (
  order_item_id uuid,
  product_name text,
  quantity integer,
  distributed_quantity integer,
  balance integer,
  destination_count integer,
  furthest_required_date date
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    oi.id,
    oi.product_name,
    oi.quantity,
    COALESCE(sum(d.quantity), 0)::integer AS distributed_quantity,
    (oi.quantity - COALESCE(sum(d.quantity), 0))::integer AS balance,
    count(d.id)::integer AS destination_count,
    max(d.required_date) AS furthest_required_date
  FROM public.sicoob_order_items oi
  LEFT JOIN public.sicoob_order_item_destinations d ON d.order_item_id = oi.id
  WHERE oi.order_id = p_order_id
    AND EXISTS (SELECT 1 FROM public.sicoob_orders o WHERE o.id = p_order_id)
  GROUP BY oi.id, oi.product_name, oi.quantity
  ORDER BY oi.created_at;
$$;

REVOKE ALL ON FUNCTION public.get_sicoob_order_items_distribution_balance(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_sicoob_order_items_distribution_balance(uuid) TO authenticated;
