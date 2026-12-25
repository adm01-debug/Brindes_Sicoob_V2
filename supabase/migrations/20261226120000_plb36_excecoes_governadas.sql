-- PLB-36: excecoes governadas com validade e limites.
--
-- Hoje a unica excecao formalizada e a de fornecedor unico
-- (sicoob_single_supplier_exceptions, PLC-60). Qualquer outro desvio --
-- autoaprovacao, aprovador sem vinculo ativo, pedido acima da alcada,
-- prazo de aprovacao vencido -- vira combinado informal: nao tem tipo,
-- nao tem validade, nao tem limite de uso e nao entra no recalcamento da
-- solicitacao de aprovacao.
--
-- Esta migration cria o registro generico de excecao com:
--   * tipo previsto na politica (lista fechada);
--   * um unico escopo (cooperativa, PA ou pedido) e uma unica regra alvo;
--   * janela de validade (inicio/fim) + limite de usos;
--   * quem solicita e quem decide (nunca a mesma pessoa);
--   * recalculcao obrigatoria da solicitacao de aprovacao ao conceder/revogar.

-- ---------------------------------------------------------------------------
-- 1. Tabela
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sicoob_policy_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL CHECK (tipo IN (
    'autoaprovacao',
    'aprovador_sem_vinculo_ativo',
    'pedido_acima_da_alcada',
    'sla_de_aprovacao_vencido',
    'revisao_depois_da_aprovacao'
  )),
  escopo text NOT NULL CHECK (escopo IN ('cooperativa', 'pa', 'pedido')),
  cooperativa_id uuid REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  pa_id uuid,
  order_id uuid REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,

  -- Regra da politica que a excecao afasta, para o recalcamento saber onde olhar.
  regra_alvo text NOT NULL,
  justificativa text NOT NULL CHECK (length(btrim(justificativa)) >= 30),

  valida_de timestamptz NOT NULL DEFAULT now(),
  valida_ate timestamptz NOT NULL,
  limite_usos integer CHECK (limite_usos IS NULL OR limite_usos > 0),
  usos integer NOT NULL DEFAULT 0 CHECK (usos >= 0),

  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'aprovada', 'rejeitada', 'revogada', 'expirada')),

  solicitado_por uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  solicitado_em timestamptz NOT NULL DEFAULT now(),
  decidido_por uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  decidido_em timestamptz,
  motivo_decisao text,
  revogado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  revogado_em timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT sicoob_policy_exceptions_janela CHECK (valida_ate > valida_de),
  CONSTRAINT sicoob_policy_exceptions_escopo_unico CHECK (
    (escopo = 'cooperativa' AND cooperativa_id IS NOT NULL AND pa_id IS NULL AND order_id IS NULL)
    OR (escopo = 'pa' AND pa_id IS NOT NULL AND order_id IS NULL)
    OR (escopo = 'pedido' AND order_id IS NOT NULL AND pa_id IS NULL)
  ),
  CONSTRAINT sicoob_policy_exceptions_decisao_com_prova CHECK (
    status = 'pendente'
    OR (status IN ('aprovada', 'rejeitada') AND decidido_por IS NOT NULL AND decidido_em IS NOT NULL)
    OR (status = 'revogada' AND revogado_por IS NOT NULL AND revogado_em IS NOT NULL)
    OR status = 'expirada'
  ),
  CONSTRAINT sicoob_policy_exceptions_limite_respeitado CHECK (
    limite_usos IS NULL OR usos <= limite_usos
  )
);

COMMENT ON TABLE public.sicoob_policy_exceptions IS
'PLB-36: excecao governada da politica de aprovacao, com tipo, escopo, validade, limite de usos e trilha de quem pediu e quem decidiu.';

CREATE INDEX IF NOT EXISTS idx_sicoob_policy_exceptions_lookup
  ON public.sicoob_policy_exceptions (tipo, status, valida_ate DESC);

CREATE INDEX IF NOT EXISTS idx_sicoob_policy_exceptions_escopo
  ON public.sicoob_policy_exceptions (cooperativa_id, pa_id, order_id);

-- Uma excecao viva por (tipo, escopo): duas concessoes simultaneas da mesma
-- regra seriam dois combinados informais concorrentes.
CREATE UNIQUE INDEX IF NOT EXISTS uq_sicoob_policy_exceptions_viva
  ON public.sicoob_policy_exceptions (
    tipo,
    COALESCE(cooperativa_id, '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE(pa_id, '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE(order_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  WHERE status IN ('pendente', 'aprovada');

CREATE OR REPLACE FUNCTION public.tg_sicoob_policy_exceptions_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sicoob_policy_exceptions_touch ON public.sicoob_policy_exceptions;
CREATE TRIGGER trg_sicoob_policy_exceptions_touch
BEFORE UPDATE ON public.sicoob_policy_exceptions
FOR EACH ROW EXECUTE FUNCTION public.tg_sicoob_policy_exceptions_touch();

-- Quem pede nao decide: o aprovador da excecao e sempre outra pessoa.
CREATE OR REPLACE FUNCTION public.tg_sicoob_policy_exceptions_segregacao()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.decidido_por IS NOT NULL AND NEW.decidido_por = NEW.solicitado_por THEN
    RAISE EXCEPTION 'PLB-36: quem solicita a excecao nao pode aprova-la'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.status = 'aprovada' AND NEW.valida_ate <= now() THEN
    RAISE EXCEPTION 'PLB-36: nao se aprova excecao com validade ja vencida'
      USING ERRCODE = '22007';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'aprovada' AND NEW.status = 'aprovada'
     AND (NEW.tipo <> OLD.tipo OR NEW.valida_ate <> OLD.valida_ate OR NEW.limite_usos IS DISTINCT FROM OLD.limite_usos) THEN
    RAISE EXCEPTION 'PLB-36: excecao aprovada e imutavel; revogue e registre outra'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sicoob_policy_exceptions_segregacao ON public.sicoob_policy_exceptions;
CREATE TRIGGER trg_sicoob_policy_exceptions_segregacao
BEFORE INSERT OR UPDATE ON public.sicoob_policy_exceptions
FOR EACH ROW EXECUTE FUNCTION public.tg_sicoob_policy_exceptions_segregacao();
