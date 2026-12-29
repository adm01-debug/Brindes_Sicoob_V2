-- SIC-030: catalogo, curadoria e preco contratado por cooperativa.
--
-- Toda cooperativa enxergava o mesmo catalogo, com o preco de tabela do fornecedor,
-- sem selecao propria nem preco negociado. Com mais de uma cooperativa ativa isso
-- deixa de ser aceitavel: cada uma pode ter itens bloqueados e preco proprio.
--
-- Desenho: a curadoria e uma EXCECAO, nunca um cadastro paralelo do catalogo. O
-- catalogo continua sendo a fonte unica dos produtos (banco externo); aqui ficam
-- apenas as linhas que dizem "para esta cooperativa, este item esta bloqueado" ou
-- "para esta cooperativa, este item custa X". Sem linha = comportamento de hoje.
-- Assim nenhuma cooperativa existente muda de preco ou de vitrine ao aplicar.

CREATE TABLE IF NOT EXISTS public.sicoob_catalogo_cooperativa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cooperativa_id uuid NOT NULL REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  /** Id do produto no catalogo externo (SSOT dos produtos). */
  produto_id text NOT NULL,
  /** Nome congelado no momento da curadoria, para auditoria sem join no banco externo. */
  produto_nome text,
  /** Preco contratado. NULL = mantem o preco de tabela do catalogo. */
  preco_contratado numeric(12,2) CHECK (preco_contratado IS NULL OR preco_contratado >= 0),
  /** Item liberado para a cooperativa. false = bloqueado (nao aparece na vitrine). */
  habilitado boolean NOT NULL DEFAULT true,
  /** Quantidade minima negociada para esta cooperativa. NULL = regra geral. */
  quantidade_minima integer CHECK (quantidade_minima IS NULL OR quantidade_minima > 0),
  observacao text,
  criado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sicoob_catalogo_cooperativa_unico UNIQUE (cooperativa_id, produto_id)
);

CREATE INDEX IF NOT EXISTS sicoob_catalogo_cooperativa_produto_idx
  ON public.sicoob_catalogo_cooperativa (produto_id);
CREATE INDEX IF NOT EXISTS sicoob_catalogo_cooperativa_bloqueados_idx
  ON public.sicoob_catalogo_cooperativa (cooperativa_id)
  WHERE habilitado IS FALSE;

COMMENT ON TABLE public.sicoob_catalogo_cooperativa IS
  'SIC-030: curadoria e preco contratado por cooperativa. Ausencia de linha = preco de tabela e item visivel (comportamento anterior).';

DROP TRIGGER IF EXISTS sicoob_catalogo_cooperativa_updated_at ON public.sicoob_catalogo_cooperativa;
CREATE TRIGGER sicoob_catalogo_cooperativa_updated_at
  BEFORE UPDATE ON public.sicoob_catalogo_cooperativa
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.sicoob_catalogo_cooperativa ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sicoob_catalogo_cooperativa_select ON public.sicoob_catalogo_cooperativa;
CREATE POLICY sicoob_catalogo_cooperativa_select ON public.sicoob_catalogo_cooperativa
  FOR SELECT TO authenticated
  USING (public.user_can_access_cooperativa(cooperativa_id));

-- Escrita e do gestor de compras/admin: preco negociado e decisao comercial,
-- nunca do usuario que apenas compra.
DROP POLICY IF EXISTS sicoob_catalogo_cooperativa_write ON public.sicoob_catalogo_cooperativa;
CREATE POLICY sicoob_catalogo_cooperativa_write ON public.sicoob_catalogo_cooperativa
  FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())) OR (public.is_gestor_compras() AND public.user_can_access_cooperativa(cooperativa_id)))
  WITH CHECK (public.is_admin((SELECT auth.uid())) OR (public.is_gestor_compras() AND public.user_can_access_cooperativa(cooperativa_id)));

GRANT SELECT ON public.sicoob_catalogo_cooperativa TO authenticated;
GRANT ALL ON public.sicoob_catalogo_cooperativa TO service_role;

-- ---------------------------------------------------------------------------
-- Leitura efetiva da vitrine de uma cooperativa: devolve apenas produto, preco
-- vigente e se esta habilitado. A aplicacao usa como override sobre o catalogo.
CREATE OR REPLACE FUNCTION public.sicoob_catalogo_efetivo(p_cooperativa_id uuid)
RETURNS TABLE (produto_id text, preco_contratado numeric, habilitado boolean, quantidade_minima integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT c.produto_id, c.preco_contratado, c.habilitado, c.quantidade_minima
    FROM public.sicoob_catalogo_cooperativa AS c
   WHERE c.cooperativa_id = p_cooperativa_id
     AND public.user_can_access_cooperativa(p_cooperativa_id);
$$;

REVOKE ALL ON FUNCTION public.sicoob_catalogo_efetivo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_catalogo_efetivo(uuid) TO authenticated, service_role;
