-- PLB-40 / c44: restaura o escopo de pedido no INSERT de comentario.
--
-- A migration 20261212270000_guardas_c44_c50_policies.sql recriou a policy
-- "sicoob_comments_insert_in_order_scope" para por o auth.uid() em subconsulta
-- (clausula c44 do aplicador) e, no caminho, perdeu o predicado de escopo que a
-- 20261212200000_plb40_sicoob_order_comments.sql tinha:
--
--   AND EXISTS (SELECT 1 FROM public.sicoob_orders o WHERE o.id = order_id)
--
-- Sem ele, o WITH CHECK ficou so `author_id = auth.uid()`: qualquer usuario
-- autenticado grava comentario em QUALQUER order_id -- de outra cooperativa ou
-- de pedido inexistente --, porque o front envia o order_id direto
-- (src/services/sicoob/orderService.ts:377-394) e nao ha RPC, trigger nem FK
-- validando o alcance. Medido em producao em 18/12/2026: o WITH CHECK da policy
-- de INSERT e `(author_id = ( SELECT auth.uid() AS uid))`, enquanto a policy de
-- SELECT mantem o EXISTS.
--
-- O EXISTS reaproveita a propria RLS de sicoob_orders: so enxerga pedido que a
-- RLS de sicoob_orders ja libera para o usuario corrente (mesmo padrao de
-- 20260912090000_sicoob_fulfillment.sql, usado em sicoob_order_shipments).
--
-- Idempotente: DROP IF EXISTS antes do CREATE. Nao altera as outras 4 policies.

DROP POLICY IF EXISTS "sicoob_comments_insert_in_order_scope" ON public.sicoob_order_comments;

CREATE POLICY "sicoob_comments_insert_in_order_scope"
  ON public.sicoob_order_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.sicoob_orders o
      WHERE o.id = order_id
    )
  );

COMMENT ON TABLE public.sicoob_order_comments IS
  'PLB-40: comentarios do pedido Sicoob. Leitura e escrita herdam o escopo da RLS de sicoob_orders pelo EXISTS; o INSERT tambem exige author_id = auth.uid().';
