CREATE OR REPLACE FUNCTION public.registrar_test_suite_run(p_test_type text, p_results jsonb, p_metadata jsonb DEFAULT NULL::jsonb)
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
$function$
