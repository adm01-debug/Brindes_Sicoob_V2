-- SIC-141: parametros operacionais por cooperativa.
--
-- Hoje qualquer prazo ou minino do fluxo e constante no codigo ou na tela. Com a
-- segunda cooperativa entrando (cada uma com politica propria de janela de
-- pedido, prazo de ocorrencia, minimo de pedido e SLA), cada ajuste exigiria
-- deploy. Aqui a regra vira dado versionado por cooperativa.
--
-- Versionamento e historico, nao edicao: uma linha vigente por cooperativa e
-- chave, e cada troca fecha a anterior (`vigente_ate`). Motivo: auditoria do
-- Sicoob pergunta "qual era o prazo em marco", e UPDATE apagaria a resposta.

CREATE TABLE IF NOT EXISTS public.sicoob_parametros_cooperativa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cooperativa_id uuid NOT NULL REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  janela_pedido_dias integer NOT NULL DEFAULT 30 CHECK (janela_pedido_dias > 0),
  prazo_ocorrencia_dias integer NOT NULL DEFAULT 90 CHECK (prazo_ocorrencia_dias > 0),
  minimo_pedido_valor numeric(12,2) NOT NULL DEFAULT 0 CHECK (minimo_pedido_valor >= 0),
  sla_atendimento_horas integer NOT NULL DEFAULT 48 CHECK (sla_atendimento_horas > 0),
  vigente_desde timestamptz NOT NULL DEFAULT now(),
  vigente_ate timestamptz,
  criado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sicoob_parametros_periodo_valido CHECK (vigente_ate IS NULL OR vigente_ate > vigente_desde)
);

-- Uma unica linha aberta por cooperativa. Os defaults so valem como fallback de
-- leitura; a cooperativa que nunca configurou continua operando como hoje.
CREATE UNIQUE INDEX IF NOT EXISTS sicoob_parametros_uma_vigente
  ON public.sicoob_parametros_cooperativa (cooperativa_id)
  WHERE vigente_ate IS NULL;

CREATE INDEX IF NOT EXISTS sicoob_parametros_historico_idx
  ON public.sicoob_parametros_cooperativa (cooperativa_id, vigente_desde DESC);

COMMENT ON TABLE public.sicoob_parametros_cooperativa IS
  'SIC-141: parametros operacionais versionados por cooperativa. Troca de valor fecha a linha vigente (vigente_ate) e abre outra — nunca UPDATE no valor.';

ALTER TABLE public.sicoob_parametros_cooperativa ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sicoob_parametros_select ON public.sicoob_parametros_cooperativa;
CREATE POLICY sicoob_parametros_select ON public.sicoob_parametros_cooperativa
  FOR SELECT TO authenticated
  USING (public.user_can_access_cooperativa(cooperativa_id));

GRANT SELECT ON public.sicoob_parametros_cooperativa TO authenticated;
GRANT ALL ON public.sicoob_parametros_cooperativa TO service_role;

-- ---------------------------------------------------------------------------
-- Leitura dos parametros vigentes. Sem linha configurada devolve os defaults,
-- para que nenhuma cooperativa existente mude de comportamento ao aplicar.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sicoob_parametros_vigentes(p_cooperativa_id uuid)
RETURNS TABLE (
  janela_pedido_dias integer,
  prazo_ocorrencia_dias integer,
  minimo_pedido_valor numeric,
  sla_atendimento_horas integer,
  configurado boolean
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    COALESCE(p.janela_pedido_dias, 30),
    COALESCE(p.prazo_ocorrencia_dias, 90),
    COALESCE(p.minimo_pedido_valor, 0),
    COALESCE(p.sla_atendimento_horas, 48),
    p.id IS NOT NULL
  FROM (SELECT 1) AS base
  LEFT JOIN public.sicoob_parametros_cooperativa p
    ON p.cooperativa_id = p_cooperativa_id
   AND p.vigente_ate IS NULL;
$$;

COMMENT ON FUNCTION public.sicoob_parametros_vigentes(uuid) IS
  'SIC-141: devolve os parametros vigentes da cooperativa. Sem configuracao retorna os defaults e configurado = false, preservando o comportamento atual.';

REVOKE ALL ON FUNCTION public.sicoob_parametros_vigentes(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_parametros_vigentes(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Gravacao: sempre versionada.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sicoob_definir_parametros_cooperativa(
  p_cooperativa_id uuid,
  p_janela_pedido_dias integer,
  p_prazo_ocorrencia_dias integer,
  p_minimo_pedido_valor numeric,
  p_sla_atendimento_horas integer,
  p_motivo text
)
RETURNS public.sicoob_parametros_cooperativa
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_agora timestamptz := clock_timestamp();
  v_novo public.sicoob_parametros_cooperativa;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sessao obrigatoria para alterar parametros.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = v_uid
      AND profiles.deleted_at IS NULL
      AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = v_uid AND ur.role::text IN ('admin', 'manager'))
  ) AND NOT public.user_can_access_cooperativa(p_cooperativa_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem permissao para alterar parametros desta cooperativa.';
  END IF;

  IF p_motivo IS NULL OR length(btrim(p_motivo)) < 5 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Informe o motivo da alteracao dos parametros.';
  END IF;

  UPDATE public.sicoob_parametros_cooperativa
     SET vigente_ate = v_agora
   WHERE cooperativa_id = p_cooperativa_id
     AND vigente_ate IS NULL;

  INSERT INTO public.sicoob_parametros_cooperativa (
    cooperativa_id, janela_pedido_dias, prazo_ocorrencia_dias,
    minimo_pedido_valor, sla_atendimento_horas, vigente_desde, criado_por
  ) VALUES (
    p_cooperativa_id, p_janela_pedido_dias, p_prazo_ocorrencia_dias,
    p_minimo_pedido_valor, p_sla_atendimento_horas, v_agora, v_uid
  )
  RETURNING * INTO v_novo;

  RETURN v_novo;
END;
$$;

COMMENT ON FUNCTION public.sicoob_definir_parametros_cooperativa(uuid, integer, integer, numeric, integer, text) IS
  'SIC-141: fecha os parametros vigentes e abre uma nova versao. Motivo obrigatorio para a trilha de auditoria.';

REVOKE ALL ON FUNCTION public.sicoob_definir_parametros_cooperativa(uuid, integer, integer, numeric, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_definir_parametros_cooperativa(uuid, integer, integer, numeric, integer, text) TO authenticated, service_role;
