CREATE OR REPLACE FUNCTION public.record_error_monitor_run(p_trigger text, p_triggered_by uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_janela constant interval := interval '5 minutes';
  v_limite_erros constant bigint := 10;
  v_erros bigint;
  v_avisar boolean := false;
  v_blocos jsonb := '[]'::jsonb;
  v_avisados integer := 0;
  v_run_id uuid;
  v_ran_at timestamptz;
BEGIN
  -- Limite superior: linha datada no futuro nao pode contar em toda execucao.
  SELECT count(*)
    INTO v_erros
    FROM public.query_telemetry q
   WHERE q.severity = 'error'
     AND q.created_at > now() - v_janela
     AND q.created_at <= now();

  IF v_erros >= v_limite_erros THEN
    -- Aviso so no cron (quem clicou em "Verificar agora" ja ve o resultado) e no
    -- maximo um por hora enquanto o pico durar. A trava le o historico, que so o
    -- servidor grava: `workspace_notifications` aceita INSERT do proprio usuario.
    v_avisar := p_trigger = 'cron' AND NOT EXISTS (
      SELECT 1 FROM public.qa_block_monitor_runs h
       WHERE h.ran_at > now() - interval '1 hour'
         AND h.blocks @> '[{"type": "ERROR_SPIKE", "notified": true}]'::jsonb
    );

    v_blocos := jsonb_build_array(jsonb_build_object(
      'type', 'ERROR_SPIKE',
      'count', v_erros,
      'message', format('%s erros de consulta nos últimos 5 min (limite %s)', v_erros, v_limite_erros),
      'notified', v_avisar
    ));
  END IF;

  INSERT INTO public.qa_block_monitor_runs AS r (trigger, triggered_by, blocks, blocks_count)
  VALUES (p_trigger, p_triggered_by, v_blocos, jsonb_array_length(v_blocos))
  RETURNING r.id, r.ran_at INTO v_run_id, v_ran_at;

  -- Regra do dono: nada e apagado. A tabela de execucoes do monitor cresce com
  -- uma linha por rodada (a cada 15 min) e e a trilha de auditoria do alerta;
  -- expurgo, se algum dia houver, sera decisao explicita e separada.

  IF v_avisar THEN
    -- Texto so com a contagem, nunca dado de cliente. O link vai apenas para
    -- quem e dev: /admin/telemetria e rota restrita a esse papel.
    INSERT INTO public.workspace_notifications
      (user_id, title, message, type, category, action_url, metadata)
    SELECT
      ur.user_id,
      'Pico de erros de consulta',
      format('Erros de consulta: %s ocorrência(s) nos últimos 5 minutos.', v_erros),
      'error',
      'system',
      CASE WHEN bool_or(ur.role::text = 'dev') THEN '/admin/telemetria' END,
      jsonb_build_object(
        'incident_key', 'error_monitor:ERROR_SPIKE',
        'source', 'sicoob-error-monitor',
        'count', v_erros,
        'run_id', v_run_id
      )
    FROM public.user_roles ur
    WHERE ur.role::text IN ('admin', 'dev')
    GROUP BY ur.user_id;

    GET DIAGNOSTICS v_avisados = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'run_id', v_run_id,
    'ran_at', v_ran_at,
    'trigger', p_trigger,
    'blocks', v_blocos,
    'notified', v_avisados
  );
END
$function$
