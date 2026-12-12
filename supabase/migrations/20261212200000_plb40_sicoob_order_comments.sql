-- PLB-40: comentarios do pedido Sicoob gravavam em public.order_comments,
-- cuja FK order_id referencia public.orders(id). Um pedido Sicoob
-- (public.sicoob_orders) nunca tem linha correspondente em public.orders,
-- entao o INSERT falha com violacao de FK (23503) sempre que o cooperado
-- tenta comentar um pedido Sicoob. Cria um dominio proprio de comentarios
-- para sicoob_orders, isolado do legado, sem tocar em public.order_comments.

CREATE TABLE IF NOT EXISTS public.sicoob_order_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.sicoob_order_comments(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id),
  author_role text,
  content text NOT NULL CHECK (length(content) > 0 AND length(content) <= 4000),
  attachments jsonb DEFAULT '[]'::jsonb,
  read_by jsonb DEFAULT '[]'::jsonb,
  is_internal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_sicoob_order_comments_order
  ON public.sicoob_order_comments(order_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sicoob_order_comments_author
  ON public.sicoob_order_comments(author_id);

ALTER TABLE public.sicoob_order_comments ENABLE ROW LEVEL SECURITY;

-- O escopo de leitura/escrita reaproveita a propria RLS de sicoob_orders: o
-- EXISTS so enxerga pedidos que a RLS de sicoob_orders ja libera para o
-- usuario corrente (mesmo padrao de
-- supabase/migrations/20260912090000_sicoob_fulfillment.sql, usado em
-- sicoob_order_shipments).
CREATE POLICY "sicoob_comments_select_in_order_scope"
  ON public.sicoob_order_comments
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.sicoob_orders o WHERE o.id = order_id));

CREATE POLICY "sicoob_comments_insert_in_order_scope"
  ON public.sicoob_order_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.sicoob_orders o WHERE o.id = order_id)
  );

CREATE POLICY "sicoob_comments_update_self"
  ON public.sicoob_order_comments
  FOR UPDATE TO authenticated
  USING (author_id = (SELECT auth.uid()))
  WITH CHECK (author_id = (SELECT auth.uid()));

CREATE POLICY "sicoob_comments_delete_self_or_admin"
  ON public.sicoob_order_comments
  FOR DELETE TO authenticated
  USING (
    author_id = (SELECT auth.uid())
    OR public.has_role((SELECT auth.uid()), 'admin'::app_role)
    OR public.has_role((SELECT auth.uid()), 'dev'::app_role)
  );

CREATE POLICY "sicoob_comments_deny_anon"
  ON public.sicoob_order_comments FOR ALL TO anon USING (false) WITH CHECK (false);

COMMENT ON TABLE public.sicoob_order_comments IS
  'Chat por pedido Sicoob (PLB-40). Dominio proprio, isolado de public.order_comments (legado), que referencia public.orders e nao public.sicoob_orders.';