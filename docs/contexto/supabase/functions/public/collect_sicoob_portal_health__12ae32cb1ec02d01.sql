CREATE OR REPLACE FUNCTION public.collect_sicoob_portal_health()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'net'
AS $function$
DECLARE
  v_falhas integer;
  v_alerta_criado integer := 0;
  v_pendente record;
BEGIN
  FOR v_pendente IN
    SELECT id, error_message
    FROM public.health_probe_runs
    WHERE ok = false AND error_message LIKE 'pendente:request_id=%'
      AND probed_at > now() - interval '30 minutes'
  LOOP
    UPDATE public.health_probe_runs r
    SET status_code = (resp.status_code)::integer,
        ok = COALESCE(resp.status_code, 0) BETWEEN 200 AND 399,
        error_message = CASE
          WHEN resp.error_msg IS NOT NULL THEN resp.error_msg
          WHEN COALESCE(resp.status_code, 0) BETWEEN 200 AND 399 THEN NULL
          WHEN resp.status_code IS NULL THEN 'sem_resposta'
          ELSE 'http_' || resp.status_code::text
        END
    FROM net._http_response resp
    WHERE r.id = v_pendente.id
      AND resp.id = replace(v_pendente.error_message, 'pendente:request_id=', '')::bigint
      AND resp.created > now() - interval '30 minutes';
  END LOOP;

  -- Sem resposta do pg_net apos 30 min, a sonda nunca coletou: conta como falha
  -- para nao mascarar indisponibilidade atras de "pendente".
  UPDATE public.health_probe_runs
  SET error_message = 'sem_resposta'
  WHERE ok = false
    AND error_message LIKE 'pendente:request_id=%'
    AND probed_at < now() - interval '30 minutes';

  SELECT count(*) INTO v_falhas
  FROM (
    SELECT ok FROM public.health_probe_runs
    ORDER BY probed_at DESC
    LIMIT 3
  ) ultimas
  WHERE NOT ok;

  IF v_falhas = 3 THEN
    INSERT INTO public.workspace_notifications
      (user_id, title, message, type, category, action_url, metadata, is_read)
    SELECT
      ur.user_id,
      'Portal indisponivel',
      'As ultimas 3 verificacoes de disponibilidade falharam. O portal pode estar fora do ar.',
      'error',
      'integrations',
      '/admin/auditoria',
      jsonb_build_object(
        'incident_key', 'portal_health_down',
        'source', 'sicoob-portal-health-monitor'
      ),
      false
    FROM public.user_roles ur
    WHERE ur.role = 'admin'
      AND NOT EXISTS (
        SELECT 1 FROM public.workspace_notifications w
        WHERE w.user_id = ur.user_id
          AND w.metadata->>'incident_key' = 'portal_health_down'
          AND w.created_at > now() - interval '1 hour'
      );
    GET DIAGNOSTICS v_alerta_criado = ROW_COUNT;
  END IF;

  -- Retencao: 30 dias de historico e suficiente para tendencia e auditoria.
  DELETE FROM public.health_probe_runs WHERE probed_at < now() - interval '30 days';

  RETURN v_alerta_criado;
END
$function$
