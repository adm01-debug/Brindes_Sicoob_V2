CREATE OR REPLACE FUNCTION public.record_ai_workflow_run(_workflow_id uuid, _status text, _summary jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_allowed boolean;
BEGIN
  IF _status NOT IN ('success', 'error', 'partial') THEN
    RAISE EXCEPTION 'status invalido: %', _status;
  END IF;

  SELECT (w.owner_id = auth.uid()) OR public.is_supervisor_or_above(auth.uid())
    INTO v_allowed
  FROM public.ai_workflows w
  WHERE w.id = _workflow_id;

  IF v_allowed IS NOT TRUE THEN
    RAISE EXCEPTION 'sem permissao para registrar execucao deste workflow'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.ai_workflows
     SET last_run_at = now(),
         last_run_status = _status,
         last_run_summary = _summary
   WHERE id = _workflow_id;

  RETURN jsonb_build_object('workflow_id', _workflow_id, 'status', _status);
END
$function$
