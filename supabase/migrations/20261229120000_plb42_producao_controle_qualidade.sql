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