-- PLC-60: cotacoes institucionais (2 a 3 propostas de fornecedores) e excecao
-- de fornecedor unico.
--
-- Regra de negocio: a cooperativa precisa comprovar concorrencia de precos.
-- Cada proposta e versionada e comparavel nos mesmos campos (quantidade,
-- tributos, frete e validade), e a escolha de fornecedor unico exige
-- justificativa registrada com autoridade.
--
-- Sem alteracao em quotes: as propostas sao um dossie anexo a cotacao e
-- nao um segundo caminho de escrita do orcamento.

-- ---------------------------------------------------------------------------
-- 1. Propostas versionadas
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sicoob_supplier_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  cooperativa_id uuid REFERENCES public.cooperativas(id) ON DELETE SET NULL,
  fornecedor_id uuid,
  fornecedor_nome text NOT NULL,
  -- Versao 1, 2, 3... por (quote, fornecedor). Nada e sobrescrito: corrigir
  -- uma proposta cria a proxima versao e preserva a anterior para auditoria.
  versao integer NOT NULL DEFAULT 1,
  quantidade integer NOT NULL CHECK (quantidade > 0),
  valor_unitario numeric(14,4) NOT NULL CHECK (valor_unitario >= 0),
  tributos numeric(14,2) NOT NULL DEFAULT 0 CHECK (tributos >= 0),
  frete numeric(14,2) NOT NULL DEFAULT 0 CHECK (frete >= 0),
  validade date,
  prazo_entrega_dias integer CHECK (prazo_entrega_dias IS NULL OR prazo_entrega_dias >= 0),
  observacoes text,
  -- Anexo opcional (PDF/imagem da proposta do fornecedor).
  anexo_path text,
  autor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sicoob_supplier_proposals_versao_unica UNIQUE (quote_id, fornecedor_nome, versao)
);

COMMENT ON TABLE public.sicoob_supplier_proposals IS
'PLC-60: propostas de fornecedor versionadas por cotacao. Versao nova preserva a anterior.';
COMMENT ON COLUMN public.sicoob_supplier_proposals.valor_unitario IS
'PLC-60: preco unitario sem tributos e sem frete; os tres campos somados dao o total comparavel.';

CREATE INDEX IF NOT EXISTS idx_sicoob_supplier_proposals_quote
  ON public.sicoob_supplier_proposals (quote_id);
CREATE INDEX IF NOT EXISTS idx_sicoob_supplier_proposals_cooperativa
  ON public.sicoob_supplier_proposals (cooperativa_id);

-- Total comparavel, calculado no banco para que tela, relatorio e edge usem
-- o mesmo numero.
CREATE OR REPLACE FUNCTION public.sicoob_proposal_total(
  p_quantidade integer,
  p_valor_unitario numeric,
  p_tributos numeric,
  p_frete numeric
) RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT ROUND(COALESCE(p_quantidade, 0) * COALESCE(p_valor_unitario, 0)
               + COALESCE(p_tributos, 0)
               + COALESCE(p_frete, 0), 2);
$$;

ALTER TABLE public.sicoob_supplier_proposals
  ADD COLUMN IF NOT EXISTS total_geral numeric(14,2)
  GENERATED ALWAYS AS (
    ROUND(quantidade * valor_unitario + tributos + frete, 2)
  ) STORED;

-- ---------------------------------------------------------------------------
-- 2. Excecao de fornecedor unico (autoridade + trilha)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sicoob_single_supplier_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  cooperativa_id uuid REFERENCES public.cooperativas(id) ON DELETE SET NULL,
  fornecedor_id uuid,
  fornecedor_nome text NOT NULL,
  -- Motivo obrigatorio: a governanca de compras exige por escrito.
  justificativa text NOT NULL CHECK (length(btrim(justificativa)) >= 30),
  categoria_motivo text NOT NULL DEFAULT 'outro'
    CHECK (categoria_motivo IN ('fornecedor_exclusivo','prazo_improrrogavel','emergencia','contrato_vigente','outro')),
  autorizado_por uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  autorizado_por_nome text,
  autorizado_em timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.sicoob_single_supplier_exceptions IS
'PLC-60: autorizacao nominal para contratar sem 2 propostas, com motivo e trilha.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_sicoob_single_supplier_exceptions_ativa
  ON public.sicoob_single_supplier_exceptions (quote_id)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_sicoob_single_supplier_exceptions_quote
  ON public.sicoob_single_supplier_exceptions (quote_id);

-- ---------------------------------------------------------------------------
-- 3. RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.sicoob_supplier_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sicoob_single_supplier_exceptions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sicoob_supplier_proposals TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.sicoob_single_supplier_exceptions TO authenticated;
GRANT EXECUTE ON FUNCTION public.sicoob_proposal_total(integer, numeric, numeric, numeric) TO authenticated;

DROP POLICY IF EXISTS "propostas da propria unidade" ON public.sicoob_supplier_proposals;
CREATE POLICY "propostas da propria unidade" ON public.sicoob_supplier_proposals
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = sicoob_supplier_proposals.quote_id
        AND (
          public.has_role(auth.uid(), 'admin'::public.app_role)
          OR q.seller_id = auth.uid()
          OR (
            sicoob_supplier_proposals.cooperativa_id IS NOT NULL
            AND sicoob_supplier_proposals.cooperativa_id = public.current_user_cooperativa_id()
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = sicoob_supplier_proposals.quote_id
        AND (
          public.has_role(auth.uid(), 'admin'::public.app_role)
          OR q.seller_id = auth.uid()
          OR (
            sicoob_supplier_proposals.cooperativa_id IS NOT NULL
            AND sicoob_supplier_proposals.cooperativa_id = public.current_user_cooperativa_id()
          )
        )
    )
  );

CREATE POLICY "excecoes da propria unidade (leitura)" ON public.sicoob_single_supplier_exceptions
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR cooperativa_id = public.current_user_cooperativa_id()
    OR autorizado_por = auth.uid()
  );

-- Quem registra a excecao assina com o proprio nome: autorizado_por = auth.uid().
CREATE POLICY "excecoes registradas em nome proprio (escrita)" ON public.sicoob_single_supplier_exceptions
  FOR INSERT TO authenticated
  WITH CHECK (
    autorizado_por = auth.uid()
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'manager'::public.app_role)
      OR cooperativa_id = public.current_user_cooperativa_id()
    )
  );

DROP POLICY IF EXISTS "excecoes revogadas por quem autorizou ou admin" ON public.sicoob_single_supplier_exceptions;
CREATE POLICY "excecoes revogadas por quem autorizou ou admin" ON public.sicoob_single_supplier_exceptions
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role) OR autorizado_por = auth.uid()
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role) OR autorizado_por = auth.uid()
  );

-- ---------------------------------------------------------------------------
-- 4. Conferencia de concorrencia
-- ---------------------------------------------------------------------------
-- Diz se a cotacao ja cumpre a regra de concorrencia. Nao bloqueia escrita:
-- a tela usa o resultado para pedir a excecao quando faltar proposta.
CREATE OR REPLACE FUNCTION public.sicoob_quote_competition_status(p_quote_id uuid)
RETURNS TABLE (
  propostas_distintas integer,
  minimo_esperado integer,
  tem_excecao boolean,
  conforme boolean
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH contagem AS (
    SELECT COUNT(DISTINCT fornecedor_nome)::integer AS n
    FROM public.sicoob_supplier_proposals
    WHERE quote_id = p_quote_id
  ), excecao AS (
    SELECT EXISTS (
      SELECT 1 FROM public.sicoob_single_supplier_exceptions
      WHERE quote_id = p_quote_id AND revoked_at IS NULL
    ) AS tem
  )
  SELECT c.n,
         2,
         e.tem,
         (c.n >= 2 OR e.tem)
  FROM contagem c, excecao e;
$$;

COMMENT ON FUNCTION public.sicoob_quote_competition_status(uuid) IS
'PLC-60: diz quantos fornecedores distintos tem proposta e se ha excecao de fornecedor unico valida.';

GRANT EXECUTE ON FUNCTION public.sicoob_quote_competition_status(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. Trilha
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sicoob_supplier_proposals_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.quote_audit_logs (quote_id, action, metadata, user_id)
  VALUES (
    COALESCE(NEW.quote_id, OLD.quote_id),
    CASE TG_OP WHEN 'INSERT' THEN 'supplier_proposal_created'
                WHEN 'UPDATE' THEN 'supplier_proposal_updated'
                ELSE 'supplier_proposal_deleted' END,
    jsonb_build_object(
      'proposal_id', COALESCE(NEW.id, OLD.id),
      'fornecedor', COALESCE(NEW.fornecedor_nome, OLD.fornecedor_nome),
      'versao', COALESCE(NEW.versao, OLD.versao),
      'total_geral', COALESCE(NEW.total_geral, OLD.total_geral)
    ),
    auth.uid()
  );
  RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN others THEN
  -- A trilha nunca derruba o cadastro da proposta.
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sicoob_supplier_proposals_audit ON public.sicoob_supplier_proposals;
CREATE TRIGGER trg_sicoob_supplier_proposals_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.sicoob_supplier_proposals
  FOR EACH ROW EXECUTE FUNCTION public.sicoob_supplier_proposals_audit();
