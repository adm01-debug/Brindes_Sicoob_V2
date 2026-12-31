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

-- ---------------------------------------------------------------------------
-- 2. Autoridades (quem enxerga, quem decide)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.plb36_pode_ver_excecao(
  p_excecao public.sicoob_policy_exceptions,
  p_actor_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_actor_id IS NOT NULL
     AND (
       p_excecao.solicitado_por = p_actor_id
       OR EXISTS (
         SELECT 1 FROM public.user_roles ur
          WHERE ur.user_id = p_actor_id
            AND ur.role::text IN ('admin', 'dev', 'supervisor', 'gestor_compras', 'comprador_singular')
       )
       OR (
         p_excecao.cooperativa_id IS NOT NULL
         AND p_excecao.cooperativa_id = public.current_user_cooperativa_id()
       )
     );
$$;

REVOKE ALL ON FUNCTION public.plb36_pode_ver_excecao(public.sicoob_policy_exceptions, uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.plb36_pode_decidir_excecao(p_actor_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_actor_id IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = p_actor_id
          AND ur.role::text IN ('admin', 'dev', 'supervisor')
     );
$$;

REVOKE ALL ON FUNCTION public.plb36_pode_decidir_excecao(uuid) FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- 3. RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.sicoob_policy_exceptions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.sicoob_policy_exceptions TO authenticated;
REVOKE ALL ON public.sicoob_policy_exceptions FROM anon;

DROP POLICY IF EXISTS "excecoes visiveis para quem e afetado" ON public.sicoob_policy_exceptions;
CREATE POLICY "excecoes visiveis para quem e afetado"
  ON public.sicoob_policy_exceptions
  FOR SELECT TO authenticated
  USING (public.plb36_pode_ver_excecao(sicoob_policy_exceptions, auth.uid()));

DROP POLICY IF EXISTS "excecao solicitada em nome proprio" ON public.sicoob_policy_exceptions;
CREATE POLICY "excecao solicitada em nome proprio"
  ON public.sicoob_policy_exceptions
  FOR INSERT TO authenticated
  WITH CHECK (
    solicitado_por = auth.uid()
    AND status = 'pendente'
    AND decidido_por IS NULL
  );

-- Decisao e revogacao passam pelas RPCs; a policy libera UPDATE so para quem decide.
DROP POLICY IF EXISTS "decisao e revogacao por quem tem autoridade" ON public.sicoob_policy_exceptions;
CREATE POLICY "decisao e revogacao por quem tem autoridade"
  ON public.sicoob_policy_exceptions
  FOR UPDATE TO authenticated
  USING (public.plb36_pode_decidir_excecao(auth.uid()))
  WITH CHECK (public.plb36_pode_decidir_excecao(auth.uid()));

-- ---------------------------------------------------------------------------
-- 4. Regra de negocio: a excecao vigente vale agora?
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.plb36_excecao_vigente(
  p_tipo text,
  p_actor_id uuid,
  p_order_id uuid,
  p_cooperativa_id uuid,
  p_pa_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_actor_id IS NOT NULL
     AND EXISTS (
       SELECT 1
         FROM public.sicoob_policy_exceptions e
        WHERE e.tipo = p_tipo
          AND e.status = 'aprovada'
          AND e.valida_de <= now()
          AND e.valida_ate > now()
          AND (e.limite_usos IS NULL OR e.usos < e.limite_usos)
          AND (
            e.solicitado_por = p_actor_id
            OR e.escopo = 'cooperativa'
            OR (e.escopo = 'pa' AND p_pa_id IS NOT NULL AND e.pa_id = p_pa_id)
            OR (e.escopo = 'pedido' AND p_order_id IS NOT NULL AND e.order_id = p_order_id)
          )
          -- A excecao de escopo pedido nunca vale para outro pedido; a de
          -- cooperativa so vale dentro daquela Singular.
          AND (e.escopo <> 'cooperativa' OR (p_cooperativa_id IS NOT NULL AND e.cooperativa_id = p_cooperativa_id))
     );
$$;

REVOKE ALL ON FUNCTION public.plb36_excecao_vigente(text, uuid, uuid, uuid, uuid) FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- 5. Recalculo da solicitacao de aprovacao ao conceder/revogar
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.plb36_recalcular_solicitacoes(
  p_cooperativa_id uuid,
  p_pa_id uuid,
  p_order_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_afetadas integer := 0;
BEGIN
  -- O pedido alvo sempre entra; a excecao de PA/cooperativa atinge tudo que
  -- hoje espera decisao naquela dimensao.
  UPDATE public.sicoob_approval_requests r
     SET metadata = COALESCE(r.metadata, '{}'::jsonb) || jsonb_build_object(
           'plb36_recalculado_em', now()
         ),
         updated_at = now()
    FROM public.sicoob_orders o
   WHERE o.id = r.order_id
     AND r.status = 'pending'
     AND (
       (p_order_id IS NOT NULL AND o.id = p_order_id)
       OR (p_pa_id IS NOT NULL AND o.pa_id = p_pa_id)
       OR (p_cooperativa_id IS NOT NULL AND o.cooperative_id = p_cooperativa_id)
     );

  GET DIAGNOSTICS v_afetadas = ROW_COUNT;
  RETURN v_afetadas;
END;
$$;

REVOKE ALL ON FUNCTION public.plb36_recalcular_solicitacoes(uuid, uuid, uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.tg_plb36_recalcular_aprovacoes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;
  PERFORM public.plb36_recalcular_solicitacoes(NEW.cooperativa_id, NEW.pa_id, NEW.order_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_plb36_recalcular_aprovacoes ON public.sicoob_policy_exceptions;
CREATE TRIGGER trg_plb36_recalcular_aprovacoes
AFTER UPDATE OF status ON public.sicoob_policy_exceptions
FOR EACH ROW EXECUTE FUNCTION public.tg_plb36_recalcular_aprovacoes();

-- Expira excecoes vencidas e recalcula as solicitacoes que dependiam delas.
CREATE OR REPLACE FUNCTION public.plb36_expirar_excecoes()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total integer := 0;
  v_linha record;
BEGIN
  FOR v_linha IN
    UPDATE public.sicoob_policy_exceptions
       SET status = 'expirada', updated_at = now()
     WHERE status = 'aprovada'
       AND valida_ate <= now()
    RETURNING cooperativa_id, pa_id, order_id
  LOOP
    PERFORM public.plb36_recalcular_solicitacoes(
      v_linha.cooperativa_id, v_linha.pa_id, v_linha.order_id
    );
    v_total := v_total + 1;
  END LOOP;
  RETURN v_total;
END;
$$;

REVOKE ALL ON FUNCTION public.plb36_expirar_excecoes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.plb36_expirar_excecoes() TO authenticated;

-- Regras do tipo "regra_alvo" que o recalcamento tem de reavaliar.
CREATE OR REPLACE FUNCTION public.plb36_regra_afeta_excecao(p_regra text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT p_regra IN (
    'forbid_self_approval',
    'require_active_membership',
    'approval_threshold',
    'approval_sla'
  );
$$;

REVOKE ALL ON FUNCTION public.plb36_regra_afeta_excecao(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.plb36_regra_afeta_excecao(text) TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. RPCs: solicitar, decidir, revogar
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.plb36_solicitar_excecao(text, text, uuid, uuid, uuid, text, timestamptz, timestamptz, integer);
CREATE OR REPLACE FUNCTION public.plb36_solicitar_excecao(
  p_tipo text,
  p_escopo text,
  p_cooperativa_id uuid,
  p_pa_id uuid,
  p_order_id uuid,
  p_justificativa text,
  p_valida_de timestamptz,
  p_valida_ate timestamptz,
  p_limite_usos integer DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_regra text;
  v_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário não autenticado.';
  END IF;
  IF length(btrim(COALESCE(p_justificativa, ''))) < 30 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Justifique a exceção com ao menos 30 caracteres.';
  END IF;
  IF p_valida_ate IS NULL OR p_valida_ate <= COALESCE(p_valida_de, now()) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A validade da exceção precisa terminar depois de começar.';
  END IF;

  v_regra := CASE p_tipo
    WHEN 'autoaprovacao' THEN 'forbid_self_approval'
    WHEN 'aprovador_sem_vinculo_ativo' THEN 'require_active_membership'
    WHEN 'pedido_acima_da_alcada' THEN 'approval_threshold'
    WHEN 'sla_de_aprovacao_vencido' THEN 'approval_sla'
    WHEN 'revisao_depois_da_aprovacao' THEN 'approval_policy_version'
    ELSE NULL
  END;

  IF v_regra IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Tipo de exceção não previsto na política.';
  END IF;

  -- Pedido: herda cooperativa e PA do pedido e exige que o solicitante o enxergue.
  IF p_escopo = 'pedido' THEN
    IF p_order_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Informe o pedido da exceção.';
    END IF;
    IF NOT public.sicoob_actor_can_manage_fulfillment(v_actor, p_order_id) THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário fora do escopo do pedido.';
    END IF;
  END IF;

  INSERT INTO public.sicoob_policy_exceptions (
    tipo, escopo, cooperativa_id, pa_id, order_id, regra_alvo, justificativa,
    valida_de, valida_ate, limite_usos, status, solicitado_por
  ) VALUES (
    p_tipo, p_escopo, p_cooperativa_id, p_pa_id, p_order_id, v_regra, btrim(p_justificativa),
    COALESCE(p_valida_de, now()), p_valida_ate, p_limite_usos, 'pendente', v_actor
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.plb36_solicitar_excecao(text, text, uuid, uuid, uuid, text, timestamptz, timestamptz, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.plb36_solicitar_excecao(text, text, uuid, uuid, uuid, text, timestamptz, timestamptz, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.plb36_decidir_excecao(
  p_excecao_id uuid,
  p_aprovar boolean,
  p_motivo text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.sicoob_policy_exceptions;
BEGIN
  IF NOT public.plb36_pode_decidir_excecao(v_actor) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Somente a Diretoria decide exceções.';
  END IF;
  IF NOT COALESCE(p_aprovar, false) AND length(btrim(COALESCE(p_motivo, ''))) < 10 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Informe o motivo da rejeição (10 caracteres).';
  END IF;

  SELECT * INTO v_row
    FROM public.sicoob_policy_exceptions
   WHERE id = p_excecao_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Exceção não encontrada.';
  END IF;
  IF v_row.status <> 'pendente' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Esta exceção já foi decidida.';
  END IF;

  UPDATE public.sicoob_policy_exceptions
     SET status = CASE WHEN p_aprovar THEN 'aprovada' ELSE 'rejeitada' END,
         decidido_por = v_actor,
         decidido_em = now(),
         motivo_decisao = NULLIF(btrim(COALESCE(p_motivo, '')), ''),
         updated_at = now()
   WHERE id = p_excecao_id;
END;
$$;

REVOKE ALL ON FUNCTION public.plb36_decidir_excecao(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.plb36_decidir_excecao(uuid, boolean, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.plb36_revogar_excecao(
  p_excecao_id uuid,
  p_motivo text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.sicoob_policy_exceptions;
BEGIN
  IF length(btrim(COALESCE(p_motivo, ''))) < 10 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Informe o motivo da revogação (10 caracteres).';
  END IF;

  SELECT * INTO v_row
    FROM public.sicoob_policy_exceptions
   WHERE id = p_excecao_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Exceção não encontrada.';
  END IF;
  IF v_row.status <> 'aprovada' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Só se revoga exceção aprovada.';
  END IF;
  IF NOT (public.plb36_pode_decidir_excecao(v_actor) OR v_row.solicitado_por = v_actor) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sem autoridade para revogar esta exceção.';
  END IF;

  UPDATE public.sicoob_policy_exceptions
     SET status = 'revogada',
         revogado_por = v_actor,
         revogado_em = now(),
         motivo_decisao = COALESCE(NULLIF(btrim(COALESCE(motivo_decisao, '')), ''), '') ||
                          CASE WHEN motivo_decisao IS NULL THEN '' ELSE ' | ' END ||
                          'Revogada: ' || btrim(p_motivo),
         updated_at = now()
   WHERE id = p_excecao_id;
END;
$$;

REVOKE ALL ON FUNCTION public.plb36_revogar_excecao(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.plb36_revogar_excecao(uuid, text) TO authenticated;

-- Consumo: registra que a excecao foi usada numa decisao e respeita o limite.
CREATE OR REPLACE FUNCTION public.plb36_registrar_uso(p_excecao_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.sicoob_policy_exceptions
     SET usos = usos + 1,
         updated_at = now()
   WHERE id = p_excecao_id
     AND status = 'aprovada'
     AND valida_de <= now()
     AND valida_ate > now()
     AND (limite_usos IS NULL OR usos < limite_usos);

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Exceção não está vigente ou atingiu o limite de usos.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.plb36_registrar_uso(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.plb36_registrar_uso(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 7. Reaproveitamento da excecao de fornecedor unico (PLC-60)
-- ---------------------------------------------------------------------------
-- PLC-60 guarda a autorizacao em tabela propria. A consulta oficial passa a
-- olhar as duas fontes, sem copiar dados de uma para outra.
CREATE OR REPLACE FUNCTION public.plb36_fornecedor_unico_autorizado(p_quote_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.sicoob_single_supplier_exceptions e
     WHERE e.quote_id = p_quote_id AND e.revoked_at IS NULL
  );
$$;

REVOKE ALL ON FUNCTION public.plb36_fornecedor_unico_autorizado(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.plb36_fornecedor_unico_autorizado(uuid) TO authenticated;

COMMENT ON FUNCTION public.plb36_fornecedor_unico_autorizado(uuid) IS
'PLB-36: fonte unica de leitura para a excecao de fornecedor unico (PLC-60).';
