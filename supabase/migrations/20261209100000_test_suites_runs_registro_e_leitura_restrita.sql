-- Órfã `test_suites_runs`: a tabela existe desde 29/05/2026 (histórico de suítes
-- não funcionais: teste de carga, fuzzing, simulação de webhook) e, medido em
-- 09/12/2026, tem 0 linhas e nenhum escritor nem leitor. Os scripts só saíam com
-- código 0/1 e o resultado se perdia no console.
--
-- Esta migration liga a ponta do banco:
--   1. escrita só pela RPC `registrar_test_suite_run` (EXECUTE só service_role);
--   2. leitura só por quem enxerga telemetria (`can_view_telemetry()`), pela UI
--      `/admin/qualidade/suites`;
--   3. a policy antiga "Admins can manage test results" (ALL, role public, sem
--      WITH CHECK) sai: autenticado nunca grava direto na tabela.
--
-- Retenção (DELETE de mais de 180 dias) e cron ficam de fora: dependem do dono.

ALTER TABLE public.test_suites_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage test results" ON public.test_suites_runs;
DROP POLICY IF EXISTS "Telemetry viewers can read test suite runs" ON public.test_suites_runs;

CREATE POLICY "Telemetry viewers can read test suite runs"
ON public.test_suites_runs
FOR SELECT
TO authenticated
USING (public.can_view_telemetry());

REVOKE ALL ON TABLE public.test_suites_runs FROM PUBLIC;
REVOKE ALL ON TABLE public.test_suites_runs FROM anon;
REVOKE ALL ON TABLE public.test_suites_runs FROM authenticated;
GRANT SELECT ON TABLE public.test_suites_runs TO authenticated;
GRANT ALL ON TABLE public.test_suites_runs TO service_role;

CREATE INDEX IF NOT EXISTS idx_test_suites_runs_tipo_executado
  ON public.test_suites_runs (test_type, executed_at DESC);

CREATE OR REPLACE FUNCTION public.registrar_test_suite_run(
  p_test_type text,
  p_results jsonb,
  p_metadata jsonb DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_id uuid;
  v_texto text;
BEGIN
  IF p_test_type IS NULL OR p_test_type NOT IN ('webhook-sim', 'load-test', 'fuzzing') THEN
    RAISE EXCEPTION 'test_type invalido: %', COALESCE(p_test_type, '<nulo>')
      USING ERRCODE = '22023';
  END IF;

  IF p_results IS NULL OR jsonb_typeof(p_results) <> 'object' THEN
    RAISE EXCEPTION 'results deve ser um objeto JSON' USING ERRCODE = '22023';
  END IF;

  IF p_metadata IS NOT NULL AND jsonb_typeof(p_metadata) <> 'object' THEN
    RAISE EXCEPTION 'metadata deve ser um objeto JSON' USING ERRCODE = '22023';
  END IF;

  v_texto := p_results::text || COALESCE(p_metadata::text, '');

  IF length(v_texto) > 65536 THEN
    RAISE EXCEPTION 'payload acima de 64 KB' USING ERRCODE = '22023';
  END IF;

  -- Segredo nunca entra no histórico: recusa chaves com nome de credencial e
  -- valores com cara de JWT.
  IF v_texto ~* '"[a-z0-9_-]*(apikey|api[_-]?key|authorization|password|secret|token|bearer|cookie|service_role)[a-z0-9_-]*"\s*:'
     OR v_texto ~ 'eyJ[A-Za-z0-9_-]{10,}[.][A-Za-z0-9_-]{10,}' THEN
    RAISE EXCEPTION 'payload com credencial recusado' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.test_suites_runs (test_type, results, metadata)
  VALUES (p_test_type, p_results, p_metadata)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$;

COMMENT ON FUNCTION public.registrar_test_suite_run(text, jsonb, jsonb) IS
  'Grava uma execução de suíte não funcional (webhook-sim, load-test, fuzzing) em test_suites_runs. EXECUTE só service_role; recusa payload com credencial.';

REVOKE ALL ON FUNCTION public.registrar_test_suite_run(text, jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.registrar_test_suite_run(text, jsonb, jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.registrar_test_suite_run(text, jsonb, jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_test_suite_run(text, jsonb, jsonb) TO service_role;
