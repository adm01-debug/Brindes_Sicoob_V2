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