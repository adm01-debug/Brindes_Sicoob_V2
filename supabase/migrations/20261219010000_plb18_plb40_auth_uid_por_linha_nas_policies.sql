-- PLB-40 / PLB-18: tira o `auth.uid()` solto das policies de
-- `sicoob_order_comments` e `art_file_attachments`, alinhando os arquivos com o
-- que o banco oficial (cfmzkthhgliqelozlmwu) ja tem.
--
-- Medido em 18/12/2026 lendo `pg_policy` em producao (somente leitura): todas
-- as policies das duas tabelas la usam `(SELECT auth.uid())`, enquanto os
-- arquivos da main ainda tem a chamada solta. `auth.uid()` solto e reavaliado
-- linha a linha (lint Supabase `auth_rls_initplan`); dentro de `(SELECT ...)` o
-- planejador calcula uma vez por query (InitPlan). Um replay a partir do repo
-- recriaria a forma lenta, ou seja o repo descreve um banco que nao existe.
--
-- Escopo: so o que esta divergente de verdade. `sicoob_comments_select_in_order_scope`
-- e `sicoob_comments_deny_anon` ja batem byte a byte com producao e ficam fora.
-- `sicoob_comments_insert_in_order_scope` tambem fica fora: ela e assunto da
-- PR #1112 (DB-46), que restaura o `EXISTS` de escopo que producao perdeu --
-- mexer nela aqui seria o mesmo conserto duas vezes, com ordem de aplicacao
-- disputada. Esta migration tem timestamp posterior ao da #1112 de proposito.
--
-- As migrations de origem (20261212200000 e 20261212230000, alem de
-- 20260416195918) estao mescladas e sao imutaveis, por isso o alinhamento vem
-- aqui, idempotente.
--
-- Nota de regra: `sicoob_comments_delete_self_or_admin` volta com o mesmo
-- `has_role(..., 'admin'|'dev')` que ja esta na main e em producao.
-- `docs/agentes/regras-dominio.md` proibe esse literal em policy NOVA e manda
-- usar helper semantico, mas nenhum helper existente expressa "admin OU dev":
-- `is_supervisor_or_above` (do qual `is_admin` e alias) tambem passa
-- `supervisor` e `manager` (`docs/RBAC_HELPERS.md:13`), e a regra 3 do mesmo
-- doc proibe helper que cheque papel literal. Trocar aqui ampliaria quem apaga
-- comentario dos outros -- decisao de negocio, nao de alinhamento. Mantido
-- verbatim de proposito; a unica mudanca e o embrulho do `auth.uid()`.

-- ---------------------------------------------------------------------------
-- public.sicoob_order_comments
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- public.art_file_attachments
-- ---------------------------------------------------------------------------
-- Alem do embrulho, producao tem `TO authenticated` nesta policy; o arquivo de
-- 20261212230000 criou sem `TO`, ou seja PUBLIC. Nao ha vazamento hoje
-- (`auth.uid()` e NULL para `anon` e toda comparacao da NULL), mas `anon` TEM
-- GRANT de SELECT na tabela (medido), entao a policy e de fato avaliada para
-- `anon` e a forma de producao e a correta.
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
        AND (
          q.seller_id = (SELECT auth.uid())
          OR public.can_manage_quotes((SELECT auth.uid()))
        )
    )
  );

-- As tres abaixo vem de 20260416195918 e continuam sem `TO` (PUBLIC), igual a
-- producao: so o embrulho muda. Restringir a `authenticated` seria
-- endurecimento alem do alinhamento e fica para o dono decidir -- nao ha
-- vazamento hoje porque `auth.uid()` e NULL para `anon` e `NULL = user_id`
-- nunca e verdadeiro.
DROP POLICY IF EXISTS "Users insert own art files" ON public.art_file_attachments;
CREATE POLICY "Users insert own art files"
  ON public.art_file_attachments FOR INSERT
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own art files" ON public.art_file_attachments;
CREATE POLICY "Users update own art files"
  ON public.art_file_attachments FOR UPDATE
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users delete own art files" ON public.art_file_attachments;
CREATE POLICY "Users delete own art files"
  ON public.art_file_attachments FOR DELETE
  USING ((SELECT auth.uid()) = user_id);
