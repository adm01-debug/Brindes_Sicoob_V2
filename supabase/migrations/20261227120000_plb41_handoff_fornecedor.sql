-- PLB-41 (indice-lacunas): passagem formal do pedido ao fornecedor.
-- Hoje a produção começa sem prova do que foi combinado com o fornecedor:
-- a versão comercial aprovada, a arte aprovada e a especificação técnica
-- vivem em tabelas separadas e nada garante que o fornecedor recebeu,
-- aceitou ou apontou divergência antes de produzir.
--
-- Esta migration cria o PACOTE IMUTÁVEL de handoff. Cada envio congela
-- (a) o snapshot comercial da versão de orçamento aprovada, (b) o id, versão
-- e hash da arte aprovada vigente, (c) a especificação técnica por item.
-- O hash do conteúdo é calculado pelo banco; o pacote só pode ser
-- substituído por um novo handoff, que invalida o anterior.

CREATE TABLE IF NOT EXISTS public.sicoob_supplier_handoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE RESTRICT,
  sequence integer NOT NULL CHECK (sequence > 0),
  quote_id uuid REFERENCES public.quotes(id) ON DELETE RESTRICT,
  artwork_version_id uuid REFERENCES public.sicoob_order_artwork_versions(id) ON DELETE RESTRICT,
  artwork_version integer CHECK (artwork_version IS NULL OR artwork_version > 0),
  artwork_sha256 text CHECK (artwork_sha256 IS NULL OR artwork_sha256 ~ '^[0-9a-f]{64}$'),
  commercial_snapshot jsonb NOT NULL CHECK (jsonb_typeof(commercial_snapshot) = 'object'),
  specification_snapshot jsonb NOT NULL CHECK (jsonb_typeof(specification_snapshot) = 'object'),
  content_sha256 text NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'sent'
    CHECK (status IN ('sent', 'accepted', 'divergent', 'superseded')),
  sent_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  sent_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  decided_at timestamptz,
  decision_note text,
  superseded_by uuid REFERENCES public.sicoob_supplier_handoffs(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, sequence),
  CHECK (
    (status = 'sent' AND decided_by IS NULL AND decided_at IS NULL AND superseded_by IS NULL)
    OR (status = 'accepted' AND decided_by IS NOT NULL AND decided_at IS NOT NULL
        AND superseded_by IS NULL AND length(trim(COALESCE(decision_note, ''))) >= 10)
    OR (status = 'divergent' AND decided_by IS NOT NULL AND decided_at IS NOT NULL
        AND superseded_by IS NULL AND length(trim(COALESCE(decision_note, ''))) >= 10)
    OR (status = 'superseded' AND superseded_by IS NOT NULL)
  ),
  CHECK ((artwork_version_id IS NULL) = (artwork_version IS NULL AND artwork_sha256 IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_sicoob_supplier_handoffs_order
  ON public.sicoob_supplier_handoffs(order_id, sequence DESC);
CREATE INDEX IF NOT EXISTS idx_sicoob_supplier_handoffs_pending
  ON public.sicoob_supplier_handoffs(order_id) WHERE status = 'sent';

-- Um único pacote vivo por pedido: o aceite ou a divergência vale apenas
-- enquanto nenhum envio novo o substituiu.
CREATE UNIQUE INDEX IF NOT EXISTS ux_sicoob_supplier_handoffs_live
  ON public.sicoob_supplier_handoffs(order_id)
  WHERE status IN ('sent', 'accepted', 'divergent');

ALTER TABLE public.sicoob_supplier_handoffs ENABLE ROW LEVEL SECURITY;

CREATE POLICY sicoob_supplier_handoffs_read ON public.sicoob_supplier_handoffs
FOR SELECT TO authenticated USING (
  public.sicoob_current_actor_can_read_order(order_id)
);

-- Leitura de `quotes` por papel de fulfillment, para montar o snapshot
-- comercial do handoff (a RLS de `quotes` é do vendedor).
CREATE OR REPLACE FUNCTION public.plb41_actor_can_read_quote(
  p_actor_id uuid,
  p_quote_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT p_actor_id IS NOT NULL AND EXISTS (
    SELECT 1
      FROM public.quotes q
      JOIN public.sicoob_orders o ON o.id = q.sicoob_order_id
     WHERE q.id = p_quote_id
       AND public.sicoob_actor_can_manage_fulfillment(p_actor_id, o.id)
  );
$function$;

REVOKE ALL ON FUNCTION public.plb41_actor_can_read_quote(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.plb41_actor_can_read_quote(uuid, uuid) TO authenticated, service_role;

-- Estados em que o handoff pode ser criado: antes de a produção começar.
CREATE OR REPLACE FUNCTION public.plb41_order_handoff_editable(p_status text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $function$
  SELECT p_status IN ('draft', 'pending', 'waiting_approval', 'escalated_to_board', 'confirmed', 'logistic');
$function$;

GRANT EXECUTE ON FUNCTION public.plb41_order_handoff_editable(text) TO authenticated, service_role;

-- Gate de produção: só entra em produção/logística com o pacote vivo aceito
-- pelo fornecedor. Pedidos que nunca passaram por handoff continuam livres
-- (não retroage sobre o histórico).
CREATE OR REPLACE FUNCTION public.plb41_require_supplier_acceptance_before_production()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NEW.status IN ('logistic', 'in_production')
     AND OLD.status IS DISTINCT FROM NEW.status
     AND EXISTS (SELECT 1 FROM public.sicoob_supplier_handoffs h WHERE h.order_id = NEW.id)
     AND NOT EXISTS (
       SELECT 1 FROM public.sicoob_supplier_handoffs h
        WHERE h.order_id = NEW.id AND h.status = 'accepted'
     ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'O fornecedor precisa aceitar o pacote (versão comercial + arte + especificação) antes da produção.';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS plb41_supplier_acceptance_before_production ON public.sicoob_orders;
CREATE TRIGGER plb41_supplier_acceptance_before_production
BEFORE UPDATE OF status ON public.sicoob_orders
FOR EACH ROW EXECUTE FUNCTION public.plb41_require_supplier_acceptance_before_production();
-- Guarda de integridade do pacote: conteúdo, remetente e arte não mudam.
CREATE OR REPLACE FUNCTION public.protect_sicoob_supplier_handoff()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NEW.order_id IS DISTINCT FROM OLD.order_id
     OR NEW.sequence IS DISTINCT FROM OLD.sequence
     OR NEW.quote_id IS DISTINCT FROM OLD.quote_id
     OR NEW.artwork_version_id IS DISTINCT FROM OLD.artwork_version_id
     OR NEW.artwork_version IS DISTINCT FROM OLD.artwork_version
     OR NEW.artwork_sha256 IS DISTINCT FROM OLD.artwork_sha256
     OR NEW.commercial_snapshot IS DISTINCT FROM OLD.commercial_snapshot
     OR NEW.specification_snapshot IS DISTINCT FROM OLD.specification_snapshot
     OR NEW.content_sha256 IS DISTINCT FROM OLD.content_sha256
     OR NEW.sent_by IS DISTINCT FROM OLD.sent_by
     OR NEW.sent_at IS DISTINCT FROM OLD.sent_at THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'O conteúdo do pacote enviado ao fornecedor é imutável; envie um novo pacote.';
  END IF;

  IF OLD.status = 'superseded' AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Pacote substituído não pode ser reativado.';
  END IF;

  IF OLD.status = 'accepted' AND NEW.status = 'sent' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Aceite do fornecedor não pode ser desfeito; envie um novo pacote.';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS plb41_protect_supplier_handoff ON public.sicoob_supplier_handoffs;
CREATE TRIGGER plb41_protect_supplier_handoff
BEFORE UPDATE ON public.sicoob_supplier_handoffs
FOR EACH ROW EXECUTE FUNCTION public.protect_sicoob_supplier_handoff();

-- Hash canônico do conteúdo (jsonb com chaves ordenadas pelo próprio tipo).
CREATE OR REPLACE FUNCTION public.plb41_handoff_content_sha256(
  p_commercial jsonb,
  p_specification jsonb,
  p_quote_id uuid,
  p_artwork_version_id uuid,
  p_artwork_sha256 text
)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $function$
  SELECT encode(digest(
    convert_to(
      jsonb_build_object(
        'quote_id', p_quote_id,
        'artwork_version_id', p_artwork_version_id,
        'artwork_sha256', p_artwork_sha256,
        'commercial', p_commercial,
        'specification', p_specification
      )::text,
      'UTF8'
    ),
    'sha256'
  ), 'hex');
$function$;

GRANT EXECUTE ON FUNCTION public.plb41_handoff_content_sha256(jsonb, jsonb, uuid, uuid, text)
  TO authenticated, service_role;

-- Envia (ou reenvia) o pacote ao fornecedor. Reenviar substitui o anterior.
CREATE OR REPLACE FUNCTION public.send_sicoob_order_supplier_handoff(
  p_order_id uuid,
  p_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_actor_id uuid := auth.uid();
  v_order public.sicoob_orders%ROWTYPE;
  v_quote public.quotes%ROWTYPE;
  v_artwork public.sicoob_order_artwork_versions%ROWTYPE;
  v_commercial jsonb;
  v_specification jsonb;
  v_items jsonb;
  v_sequence integer;
  v_previous uuid;
  v_content_sha256 text;
  v_handoff_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticação obrigatória.';
  END IF;

  SELECT * INTO v_order FROM public.sicoob_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido não encontrado.';
  END IF;
  IF NOT public.sicoob_actor_can_manage_fulfillment(v_actor_id, p_order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Você não pode enviar este pedido ao fornecedor.';
  END IF;
  IF NOT public.plb41_order_handoff_editable(v_order.status) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'O pedido já entrou em produção; o pacote não pode ser reenviado.';
  END IF;

  SELECT * INTO v_quote FROM public.quotes
   WHERE sicoob_order_id = p_order_id AND is_latest_version
   ORDER BY version DESC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'O pedido não tem versão comercial vinculada.';
  END IF;
  IF v_quote.status::text NOT IN ('approved', 'sent') THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'A versão comercial precisa estar aprovada antes de ir ao fornecedor.';
  END IF;

  SELECT * INTO v_artwork FROM public.sicoob_order_artwork_versions
   WHERE order_id = p_order_id AND is_latest AND status = 'approved';
  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'A arte vigente precisa estar aprovada antes de ir ao fornecedor.';
  END IF;

  SELECT COALESCE(jsonb_agg(
           jsonb_build_object(
             'id', oi.id,
             'product_name', oi.product_name,
             'quantity', oi.quantity,
             'unit_price', oi.unit_price,
             'total_price', oi.total_price
           ) ORDER BY oi.created_at, oi.id
         ), '[]'::jsonb)
    INTO v_items
    FROM public.sicoob_order_items oi
   WHERE oi.order_id = p_order_id;

  v_commercial := jsonb_build_object(
    'quote_id', v_quote.id,
    'quote_version', v_quote.version,
    'quote_number', v_quote.quote_number,
    'status', v_quote.status,
    'approved_by', v_quote.approved_by,
    'approved_at', v_quote.approved_at,
    'total', v_quote.total,
    'subtotal', v_quote.subtotal,
    'discount_percent', v_quote.discount_percent,
    'discount_amount', v_quote.discount_amount,
    'payment_terms', v_quote.payment_terms,
    'delivery_time', v_quote.delivery_time,
    'shipping_type', v_quote.shipping_type,
    'shipping_cost', v_quote.shipping_cost,
    'valid_until', v_quote.valid_until,
    'order_number', v_order.order_number,
    'order_total', v_order.total_amount
  );

  v_specification := jsonb_build_object(
    'order_id', p_order_id,
    'delivery_address', v_order.delivery_address,
    'requires_artwork', v_order.requires_artwork,
    'is_pilot_order', v_order.is_pilot_order,
    'note', NULLIF(trim(COALESCE(p_note, '')), ''),
    'items', v_items
  );

  v_content_sha256 := public.plb41_handoff_content_sha256(
    v_commercial, v_specification, v_quote.id, v_artwork.id, v_artwork.file_sha256
  );

  SELECT id INTO v_previous
    FROM public.sicoob_supplier_handoffs
   WHERE order_id = p_order_id AND status IN ('sent', 'accepted', 'divergent')
   FOR UPDATE;

  SELECT COALESCE(max(sequence), 0) + 1 INTO v_sequence
    FROM public.sicoob_supplier_handoffs WHERE order_id = p_order_id;

  INSERT INTO public.sicoob_supplier_handoffs (
    order_id, sequence, quote_id, artwork_version_id, artwork_version, artwork_sha256,
    commercial_snapshot, specification_snapshot, content_sha256, sent_by
  ) VALUES (
    p_order_id, v_sequence, v_quote.id, v_artwork.id, v_artwork.version, v_artwork.file_sha256,
    v_commercial, v_specification, v_content_sha256, v_actor_id
  ) RETURNING id INTO v_handoff_id;

  IF v_previous IS NOT NULL THEN
    UPDATE public.sicoob_supplier_handoffs
       SET status = 'superseded', superseded_by = v_handoff_id
     WHERE id = v_previous;
  END IF;

  RETURN v_handoff_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.send_sicoob_order_supplier_handoff(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_sicoob_order_supplier_handoff(uuid, text) TO authenticated, service_role;
-- Aceite ou divergência declarada sobre o pacote vivo.
CREATE OR REPLACE FUNCTION public.decide_sicoob_order_supplier_handoff(
  p_handoff_id uuid,
  p_decision text,
  p_note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_actor_id uuid := auth.uid();
  v_handoff public.sicoob_supplier_handoffs%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticação obrigatória.';
  END IF;
  IF p_decision NOT IN ('accepted', 'divergent') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Decisão do fornecedor inválida.';
  END IF;
  IF length(trim(COALESCE(p_note, ''))) < 10 THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Registre a resposta do fornecedor com ao menos 10 caracteres.';
  END IF;

  SELECT * INTO v_handoff FROM public.sicoob_supplier_handoffs
   WHERE id = p_handoff_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pacote não encontrado.';
  END IF;
  IF v_handoff.status <> 'sent' THEN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'Este pacote já foi decidido ou substituído.';
  END IF;
  IF NOT public.sicoob_actor_can_manage_fulfillment(v_actor_id, v_handoff.order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Você não pode registrar a resposta deste pedido.';
  END IF;

  UPDATE public.sicoob_supplier_handoffs
     SET status = p_decision,
         decided_by = v_actor_id,
         decided_at = now(),
         decision_note = trim(p_note)
   WHERE id = v_handoff.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.decide_sicoob_order_supplier_handoff(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decide_sicoob_order_supplier_handoff(uuid, text, text) TO authenticated, service_role;

-- Pacote vivo do pedido, com o resultado derivado do estado real.
CREATE OR REPLACE FUNCTION public.get_sicoob_order_supplier_handoff(p_order_id uuid)
RETURNS TABLE (
  handoff_id uuid,
  sequence integer,
  status text,
  quote_version integer,
  artwork_version integer,
  content_sha256 text,
  sent_by uuid,
  sent_at timestamptz,
  decided_at timestamptz,
  decision_note text,
  divergences text[]
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NOT public.sicoob_current_actor_can_read_order(p_order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Você não pode ler este pedido.';
  END IF;

  RETURN QUERY
  SELECT
    h.id,
    h.sequence,
    h.status,
    v_quote.version,
    h.artwork_version,
    h.content_sha256,
    h.sent_by,
    h.sent_at,
    h.decided_at,
    h.decision_note,
    ARRAY(
      SELECT motivo
        FROM unnest(ARRAY[
          CASE WHEN h.quote_id IS NULL THEN 'sem versão comercial' END,
          CASE WHEN h.artwork_version_id IS NULL THEN 'sem arte aprovada' END,
          CASE WHEN h.content_sha256 IS NULL THEN 'sem hash do pacote' END,
          CASE WHEN h.status = 'divergent' THEN 'divergência declarada pelo fornecedor' END
        ]) AS motivo
       WHERE motivo IS NOT NULL
    )
  FROM public.sicoob_supplier_handoffs h
  LEFT JOIN public.quotes v_quote ON v_quote.id = h.quote_id
  WHERE h.order_id = p_order_id
  ORDER BY h.sequence DESC
  LIMIT 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_sicoob_order_supplier_handoff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_sicoob_order_supplier_handoff(uuid) TO authenticated, service_role;

-- Fila de pacotes aguardando resposta do fornecedor (visão operacional).
CREATE OR REPLACE FUNCTION public.list_sicoob_supplier_handoffs_pending()
RETURNS TABLE (
  handoff_id uuid,
  order_id uuid,
  order_number text,
  cooperative_id uuid,
  cooperative_name text,
  sequence integer,
  status text,
  sent_at timestamptz,
  sent_by uuid
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT
    h.id,
    h.order_id,
    o.order_number,
    o.cooperative_id,
    c.nome,
    h.sequence,
    h.status,
    h.sent_at,
    h.sent_by
  FROM public.sicoob_supplier_handoffs h
  JOIN public.sicoob_orders o ON o.id = h.order_id
  LEFT JOIN public.cooperativas c ON c.id = o.cooperative_id
  WHERE h.status IN ('sent', 'divergent')
    AND public.sicoob_current_actor_can_read_order(h.order_id)
  ORDER BY h.sent_at ASC;
$function$;

REVOKE ALL ON FUNCTION public.list_sicoob_supplier_handoffs_pending() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_sicoob_supplier_handoffs_pending() TO authenticated, service_role;

GRANT SELECT ON public.sicoob_supplier_handoffs TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.sicoob_supplier_handoffs FROM authenticated, anon, PUBLIC;
REVOKE ALL ON public.sicoob_supplier_handoffs FROM anon;