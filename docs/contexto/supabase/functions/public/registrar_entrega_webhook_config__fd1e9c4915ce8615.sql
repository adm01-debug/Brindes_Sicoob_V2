CREATE OR REPLACE FUNCTION public.registrar_entrega_webhook_config(p_id uuid, p_sucesso boolean, p_limite integer DEFAULT 5)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_ativo boolean;
  v_falhas integer;
  v_desliga boolean;
  v_agora timestamptz := pg_catalog.now();
  v_resultado jsonb;
BEGIN
  SELECT c.is_active, c.consecutive_failures
    INTO v_ativo, v_falhas
  FROM public.webhook_configs c
  WHERE c.id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Destino já inativo não "desliga de novo": preserva quando caiu de verdade.
  v_desliga := NOT p_sucesso AND COALESCE(v_ativo, false) AND (v_falhas + 1) >= p_limite;

  UPDATE public.webhook_configs c
  SET last_triggered_at = v_agora,
      total_calls = COALESCE(c.total_calls, 0) + 1,
      failed_calls = COALESCE(c.failed_calls, 0) + (CASE WHEN p_sucesso THEN 0 ELSE 1 END),
      consecutive_failures = CASE WHEN p_sucesso THEN 0 ELSE c.consecutive_failures + 1 END,
      is_active = CASE WHEN v_desliga THEN false ELSE c.is_active END,
      auto_disabled_at = CASE WHEN v_desliga THEN v_agora ELSE c.auto_disabled_at END,
      auto_disabled_reason = CASE
        WHEN v_desliga THEN (c.consecutive_failures + 1)::text || ' falhas consecutivas (circuit breaker)'
        ELSE c.auto_disabled_reason
      END
  WHERE c.id = p_id
  RETURNING pg_catalog.jsonb_build_object(
    'consecutive_failures', c.consecutive_failures,
    'is_active', c.is_active,
    'auto_disabled', v_desliga
  ) INTO STRICT v_resultado;

  RETURN v_resultado;
END;
$function$
