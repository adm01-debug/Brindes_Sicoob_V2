-- PLB-42: producao e controle de qualidade por lote.
-- Hoje o pedido entra em producao e nada registra o que o fornecedor confirmou
-- produzir (material, tecnica), quanto produziu, quanto saiu com defeito e qual
-- arte valeu. Defeito so aparece no recebimento, como ocorrencia (PLB-27).
-- Esta migration cria o lote de producao por item, com:
--   * confirmacao formal de material e tecnica antes de produzir;
--   * contagem produzida / rejeitada / pendente, nunca acima do pedido;
--   * inspecao amarrada a arte aprovada vigente no momento da abertura;
--   * rejeicao que abre ocorrencia (PLB-27) para o item do lote.

CREATE TABLE IF NOT EXISTS public.sicoob_production_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE RESTRICT,
  order_item_id uuid NOT NULL REFERENCES public.sicoob_order_items(id) ON DELETE RESTRICT,
  batch_number integer NOT NULL CHECK (batch_number > 0),
  supplier_name text NOT NULL CHECK (length(trim(supplier_name)) > 0),
  material text NOT NULL CHECK (length(trim(material)) > 0),
  tecnica text NOT NULL CHECK (length(trim(tecnica)) > 0),
  material_confirmado_em timestamptz,
  material_confirmado_por uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  art_version_id uuid REFERENCES public.sicoob_order_artwork_versions(id) ON DELETE RESTRICT,
  art_version integer,
  quantidade_planejada integer NOT NULL CHECK (quantidade_planejada > 0),
  quantidade_produzida integer NOT NULL DEFAULT 0 CHECK (quantidade_produzida >= 0),
  quantidade_rejeitada integer NOT NULL DEFAULT 0 CHECK (quantidade_rejeitada >= 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'in_production', 'inspected', 'approved', 'rejected', 'cancelled')),
  started_at timestamptz,
  finished_at timestamptz,
  inspected_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  inspected_at timestamptz,
  inspection_note text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_item_id, batch_number),
  CHECK (quantidade_produzida + quantidade_rejeitada <= quantidade_planejada),
  CHECK ((art_version_id IS NULL) = (art_version IS NULL)),
  CHECK (
    (status IN ('draft', 'in_production') AND inspected_by IS NULL AND inspected_at IS NULL)
    OR (status IN ('inspected', 'approved', 'rejected') AND inspected_by IS NOT NULL AND inspected_at IS NOT NULL)
    OR (status = 'cancelled')
  )
);

CREATE INDEX IF NOT EXISTS idx_sicoob_production_batches_order
  ON public.sicoob_production_batches(order_id, status);

-- Um lote em andamento por item: dois lotes abertos duplicariam a contagem.
CREATE UNIQUE INDEX IF NOT EXISTS ux_sicoob_production_batches_aberto
  ON public.sicoob_production_batches(order_item_id)
  WHERE status IN ('draft', 'in_production');

ALTER TABLE public.sicoob_production_batches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sicoob_production_batches_read ON public.sicoob_production_batches;
CREATE POLICY sicoob_production_batches_read ON public.sicoob_production_batches
FOR SELECT TO authenticated
USING (public.sicoob_current_actor_can_read_order(order_id));

GRANT SELECT ON public.sicoob_production_batches TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.sicoob_production_batches FROM authenticated, anon, PUBLIC;

DROP TRIGGER IF EXISTS trg_sicoob_production_batches_updated_at ON public.sicoob_production_batches;
CREATE TRIGGER trg_sicoob_production_batches_updated_at
BEFORE UPDATE ON public.sicoob_production_batches
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
-- Arte aprovada vigente do item no momento da abertura do lote. O lote nasce
-- amarrado a ela: produzir contra arte nao aprovada nao prova nada.
CREATE OR REPLACE FUNCTION public.plb42_arte_aprovada_vigente(p_item_id uuid, p_order_id uuid)
RETURNS TABLE (art_version_id uuid, art_version integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT a.id, a.version
    FROM public.sicoob_order_artwork_versions a
   WHERE a.status = 'approved'
     AND (
       a.sicoob_order_item_id = p_item_id
       OR (a.sicoob_order_item_id IS NULL AND a.order_id = p_order_id)
     )
   ORDER BY (a.sicoob_order_item_id IS NOT NULL) DESC, a.version DESC
   LIMIT 1;
$$;

-- Abre (ou reinicia) o lote de producao de um item.
CREATE OR REPLACE FUNCTION public.open_sicoob_production_batch(
  p_order_id uuid,
  p_item_id uuid,
  p_supplier_name text,
  p_material text,
  p_tecnica text,
  p_quantidade_planejada integer DEFAULT NULL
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
  v_art record;
  v_seq integer;
  v_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;
  IF NULLIF(trim(COALESCE(p_supplier_name, '')), '') IS NULL
     OR NULLIF(trim(COALESCE(p_material, '')), '') IS NULL
     OR NULLIF(trim(COALESCE(p_tecnica, '')), '') IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Fornecedor, material e tecnica sao obrigatorios.';
  END IF;

  SELECT * INTO v_order FROM public.sicoob_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido nao encontrado.';
  END IF;
  IF v_order.cooperative_id IS NULL
     OR NOT public.sicoob_actor_can_manage_fulfillment(v_actor, v_order.cooperative_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia de expedicao nesta cooperativa.';
  END IF;
  IF v_order.status NOT IN ('confirmed', 'in_production', 'in_separation') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Pedido nao esta em fase de producao.';
  END IF;

  SELECT * INTO v_item FROM public.sicoob_order_items WHERE id = p_item_id AND order_id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Item nao pertence a este pedido.';
  END IF;

  SELECT * INTO v_art FROM public.plb42_arte_aprovada_vigente(p_item_id, p_order_id);
  IF v_art IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Item sem arte aprovada vigente: abra o lote so depois da aprovacao.';
  END IF;

  SELECT COALESCE(max(batch_number), 0) + 1 INTO v_seq
    FROM public.sicoob_production_batches WHERE order_item_id = p_item_id;

  INSERT INTO public.sicoob_production_batches (
    order_id, order_item_id, batch_number, supplier_name, material, tecnica,
    art_version_id, art_version, quantidade_planejada, created_by
  ) VALUES (
    p_order_id, p_item_id, v_seq, trim(p_supplier_name), trim(p_material), trim(p_tecnica),
    v_art.art_version_id, v_art.art_version,
    COALESCE(p_quantidade_planejada, v_item.quantity), v_actor
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.open_sicoob_production_batch(uuid, uuid, text, text, text, integer)
  TO authenticated;
-- Confirma material e tecnica apos o fornecedor responder.
CREATE OR REPLACE FUNCTION public.confirm_sicoob_production_batch_material(
  p_batch_id uuid,
  p_material text,
  p_tecnica text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_batch public.sicoob_production_batches%ROWTYPE;
  v_coop uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;
  IF NULLIF(trim(COALESCE(p_material, '')), '') IS NULL
     OR NULLIF(trim(COALESCE(p_tecnica, '')), '') IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Material e tecnica sao obrigatorios.';
  END IF;

  SELECT * INTO v_batch FROM public.sicoob_production_batches WHERE id = p_batch_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Lote nao encontrado.';
  END IF;
  IF v_batch.status NOT IN ('draft', 'in_production') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Lote ja encerrado.';
  END IF;

  SELECT cooperative_id INTO v_coop FROM public.sicoob_orders WHERE id = v_batch.order_id;
  IF v_coop IS NULL OR NOT public.sicoob_actor_can_manage_fulfillment(v_actor, v_coop) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia de expedicao nesta cooperativa.';
  END IF;

  UPDATE public.sicoob_production_batches
     SET material = trim(p_material),
         tecnica = trim(p_tecnica),
         material_confirmado_em = now(),
         material_confirmado_por = v_actor,
         status = CASE WHEN status = 'draft' THEN 'in_production' ELSE status END,
         started_at = COALESCE(started_at, now())
   WHERE id = p_batch_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_sicoob_production_batch_material(uuid, text, text) TO authenticated;

-- Aponta quantidade produzida e rejeitada. Somatorio nunca passa do planejado.
CREATE OR REPLACE FUNCTION public.record_sicoob_production_batch(
  p_batch_id uuid,
  p_produzida integer,
  p_rejeitada integer DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_batch public.sicoob_production_batches%ROWTYPE;
  v_coop uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;
  IF p_produzida IS NULL OR p_produzida < 0 OR p_rejeitada IS NULL OR p_rejeitada < 0 THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Quantidades nao podem ser negativas.';
  END IF;

  SELECT * INTO v_batch FROM public.sicoob_production_batches WHERE id = p_batch_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Lote nao encontrado.';
  END IF;
  IF v_batch.status NOT IN ('in_production', 'draft') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Lote nao esta em producao.';
  END IF;
  IF v_batch.material_confirmado_em IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Confirme material e tecnica antes de apontar producao.';
  END IF;
  IF p_produzida + p_rejeitada > v_batch.quantidade_planejada THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Producao mais rejeicao passam da quantidade planejada do lote.';
  END IF;

  SELECT cooperative_id INTO v_coop FROM public.sicoob_orders WHERE id = v_batch.order_id;
  IF v_coop IS NULL OR NOT public.sicoob_actor_can_manage_fulfillment(v_actor, v_coop) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia de expedicao nesta cooperativa.';
  END IF;

  UPDATE public.sicoob_production_batches
     SET quantidade_produzida = p_produzida,
         quantidade_rejeitada = p_rejeitada
   WHERE id = p_batch_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_sicoob_production_batch(uuid, integer, integer) TO authenticated;
-- Inspecao: aprova o lote ou reprova. Reprovacao abre ocorrencia (PLB-27).
CREATE OR REPLACE FUNCTION public.inspect_sicoob_production_batch(
  p_batch_id uuid,
  p_aprovado boolean,
  p_nota text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_batch public.sicoob_production_batches%ROWTYPE;
  v_coop uuid;
  v_art_ok boolean;
  v_incident uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;
  IF p_nota IS NULL OR char_length(btrim(p_nota)) < 10 THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Nota da inspecao precisa de ao menos 10 caracteres.';
  END IF;

  SELECT * INTO v_batch FROM public.sicoob_production_batches WHERE id = p_batch_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Lote nao encontrado.';
  END IF;
  IF v_batch.status NOT IN ('in_production', 'inspected') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Lote nao esta disponivel para inspecao.';
  END IF;

  SELECT cooperative_id INTO v_coop FROM public.sicoob_orders WHERE id = v_batch.order_id;
  IF v_coop IS NULL OR NOT public.sicoob_actor_can_manage_fulfillment(v_actor, v_coop) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia de expedicao nesta cooperativa.';
  END IF;

  -- A arte aprovada que amparava o lote nao pode ter sido substituida.
  SELECT EXISTS (
    SELECT 1 FROM public.sicoob_order_artwork_versions a
     WHERE a.id = v_batch.art_version_id AND a.status = 'approved'
  ) INTO v_art_ok;
  IF NOT v_art_ok THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Arte do lote nao esta mais aprovada: reabra o lote antes da inspecao.';
  END IF;

  UPDATE public.sicoob_production_batches
     SET status = CASE WHEN p_aprovado THEN 'approved' ELSE 'rejected' END,
         inspected_by = v_actor,
         inspected_at = now(),
         inspection_note = btrim(p_nota),
         finished_at = COALESCE(finished_at, now())
   WHERE id = p_batch_id;

  IF NOT p_aprovado THEN
    INSERT INTO public.sicoob_order_incidents (
      order_id, order_item_id, categoria, descricao, evidencias, aberto_por
    ) VALUES (
      v_batch.order_id, v_batch.order_item_id, 'avaria',
      format('Lote %s reprovado na inspecao (%s rejeitadas de %s): %s',
             v_batch.batch_number, v_batch.quantidade_rejeitada,
             v_batch.quantidade_planejada, btrim(p_nota)),
      '[]'::jsonb, v_actor
    )
    RETURNING id INTO v_incident;
  END IF;

  RETURN v_incident;
END;
$$;

GRANT EXECUTE ON FUNCTION public.inspect_sicoob_production_batch(uuid, boolean, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_sicoob_production_batch(p_batch_id uuid, p_motivo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_batch public.sicoob_production_batches%ROWTYPE;
  v_coop uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;
  IF p_motivo IS NULL OR char_length(btrim(p_motivo)) < 10 THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Motivo do cancelamento precisa de ao menos 10 caracteres.';
  END IF;

  SELECT * INTO v_batch FROM public.sicoob_production_batches WHERE id = p_batch_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Lote nao encontrado.';
  END IF;
  IF v_batch.status IN ('approved', 'rejected', 'cancelled') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Lote encerrado nao pode ser cancelado.';
  END IF;

  SELECT cooperative_id INTO v_coop FROM public.sicoob_orders WHERE id = v_batch.order_id;
  IF v_coop IS NULL OR NOT public.sicoob_actor_can_manage_fulfillment(v_actor, v_coop) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia de expedicao nesta cooperativa.';
  END IF;

  UPDATE public.sicoob_production_batches
     SET status = 'cancelled',
         inspection_note = btrim(p_motivo),
         finished_at = COALESCE(finished_at, now())
   WHERE id = p_batch_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_sicoob_production_batch(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_sicoob_production_batches(p_order_id uuid)
RETURNS SETOF public.sicoob_production_batches
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT b.*
    FROM public.sicoob_production_batches b
   WHERE b.order_id = p_order_id
     AND public.sicoob_current_actor_can_read_order(b.order_id)
   ORDER BY b.order_item_id, b.batch_number;
$$;

GRANT EXECUTE ON FUNCTION public.list_sicoob_production_batches(uuid) TO authenticated;