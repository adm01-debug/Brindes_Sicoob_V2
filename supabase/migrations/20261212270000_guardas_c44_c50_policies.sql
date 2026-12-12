-- Guardas c44/c50 do aplicador (scripts/db/apply-sicoob-migrations.mjs):
--   c44  nenhuma policy de public pode ter auth.uid()/auth.role()/auth.jwt()
--        cru no predicado -- o initplan precisa estar em subconsulta;
--   c50  nenhuma policy com roles de PUBLIC pode chamar funcao que anon executa
--        -- toda policy precisa declarar TO <papel>.
--
-- As migrations 20261212200000 (PLB-40) e 20261212230000 (PLB-18) estao na main
-- e violam as duas clausulas: o lote de aplicacao inteiro e abortado com
-- "O contrato critico nao foi produzido". Como elas ja foram mergeadas, o
-- conserto vem como delta aqui, nao como edicao do arquivo original.

-- PLB-40: public.sicoob_order_comments
DROP POLICY IF EXISTS "sicoob_comments_insert_in_order_scope" ON public.sicoob_order_comments;
CREATE POLICY "sicoob_comments_insert_in_order_scope"
  ON public.sicoob_order_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "sicoob_comments_update_self" ON public.sicoob_order_comments;
CREATE POLICY "sicoob_comments_update_self"
  ON public.sicoob_order_comments
  FOR UPDATE TO authenticated
  USING (author_id = (SELECT auth.uid()))
  WITH CHECK (author_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "sicoob_comments_delete_self_or_admin" ON public.sicoob_order_comments;
CREATE POLICY "sicoob_comments_delete_self_or_admin"
  ON public.sicoob_order_comments
  FOR DELETE TO authenticated
  USING (
    author_id = (SELECT auth.uid())
    OR public.has_role((SELECT auth.uid()), 'admin'::app_role)
    OR public.has_role((SELECT auth.uid()), 'dev'::app_role)
  );

-- PLB-18: public.art_file_attachments
DROP POLICY IF EXISTS "art_file_attachments_select_scope" ON public.art_file_attachments;
CREATE POLICY "art_file_attachments_select_scope"
  ON public.art_file_attachments
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR EXISTS (
      SELECT 1 FROM public.quote_items qi
      JOIN public.quotes q ON q.id = qi.quote_id
      WHERE qi.id = art_file_attachments.quote_item_id
        AND (q.seller_id = (SELECT auth.uid()) OR public.can_manage_quotes((SELECT auth.uid())))
    )
  );
