CREATE OR REPLACE FUNCTION public.collect_cron_dispatch_results()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'net'
AS $function$
DECLARE
  v_alvo record;
  v_falhas integer;
  v_alerta_criado integer := 0;
  v_total_alertas integer := 0;
BEGIN
  -- `DISTINCT ON (r.id)` + janela de tempo evitam atribuir a resposta ao
  -- disparo errado quando o pg_net recicla request_id (20261015102000).
  -- A janela aceita resposta ate 5 s ANTES do disparo porque o relogio de
  -- `net._http_response.created` tem skew em relacao a `requested_at` e grava
  -- a resposta alguns ms antes em ~0,5% dos casos: o `>=` cru descartava
  -- resposta valida e virava timeout falso (medido em producao e corrigido em
  -- 20261127153000 para `monitor_sicoob_approval_worker`). O despacho mais
  -- proximo esta a 2 min (cron `*/2`), entao a janela de 5 s nao alcanca o
  -- disparo anterior.
  WITH respostas AS (
    SELECT DISTINCT ON (r.id)
      d.id AS run_id,
      r.status_code,
      r.error_msg,
      r.content,
      r.timed_out,
      r.created
    FROM net._http_response r
    JOIN public.cron_dispatch_runs d
      ON d.request_id = r.id
     AND d.state = 'queued'
     AND r.created >= d.requested_at - interval '5 seconds'
    ORDER BY r.id, d.requested_at DESC, d.id DESC
  )
  UPDATE public.cron_dispatch_runs d
     SET state = CASE
           WHEN resp.timed_out IS TRUE THEN 'timed_out'
           WHEN resp.error_msg IS NOT NULL THEN 'failed'
           WHEN COALESCE(resp.status_code, 0) NOT BETWEEN 200 AND 399 THEN 'failed'
           ELSE 'succeeded'
         END,
         status_code = resp.status_code,
         error_message = CASE
           WHEN resp.timed_out IS NOT TRUE
            AND resp.error_msg IS NULL
            AND COALESCE(resp.status_code, 0) BETWEEN 200 AND 399 THEN NULL
           ELSE left(COALESCE(resp.error_msg, resp.content), 1000)
         END,
         completed_at = COALESCE(resp.created, clock_timestamp())
    FROM respostas resp
   WHERE d.id = resp.run_id;

  -- Sem resposta do pg_net depois de 5 minutos (o maior timeout dos dois
  -- despachos registrados aqui e de 60s), a chamada nunca foi coletada: conta
  -- como falha, nunca como verde.
  UPDATE public.cron_dispatch_runs
     SET state = 'timed_out',
         error_message = 'sem_resposta_do_pg_net',
         completed_at = clock_timestamp()
   WHERE state = 'queued'
     AND requested_at < clock_timestamp() - interval '5 minutes';

  FOR v_alvo IN
    SELECT DISTINCT target
    FROM public.cron_dispatch_runs
    WHERE requested_at > clock_timestamp() - interval '24 hours'
  LOOP
    SELECT count(*) INTO v_falhas
    FROM (
      SELECT state
      FROM public.cron_dispatch_runs
      WHERE target = v_alvo.target
        AND state <> 'queued'
      ORDER BY requested_at DESC
      LIMIT 3
    ) ultimas
    WHERE state <> 'succeeded';

    IF v_falhas = 3 THEN
      INSERT INTO public.workspace_notifications
        (user_id, title, message, type, category, action_url, metadata, is_read)
      SELECT
        ur.user_id,
        'Rotina automatica falhando',
        'As 3 ultimas chamadas do cron para ' || v_alvo.target ||
          ' falharam. A rotina esta agendada, mas o destino nao responde.',
        'error',
        'integrations',
        '/admin/auditoria',
        jsonb_build_object(
          'incident_key', 'cron_dispatch_down:' || v_alvo.target,
          'source', 'sicoob-cron-dispatch-monitor',
          'target', v_alvo.target
        ),
        false
      FROM public.user_roles ur
      WHERE ur.role = 'admin'
        AND NOT EXISTS (
          SELECT 1 FROM public.workspace_notifications w
          WHERE w.user_id = ur.user_id
            AND w.metadata->>'incident_key' = 'cron_dispatch_down:' || v_alvo.target
            AND w.created_at > clock_timestamp() - interval '1 hour'
        );
      GET DIAGNOSTICS v_alerta_criado = ROW_COUNT;
      v_total_alertas := v_total_alertas + v_alerta_criado;
    END IF;
  END LOOP;

  -- Retencao de 30 dias, igual a sicoob_approval_worker_dispatches.
  DELETE FROM public.cron_dispatch_runs
   WHERE requested_at < clock_timestamp() - interval '30 days';

  RETURN v_total_alertas;
END
$function$
