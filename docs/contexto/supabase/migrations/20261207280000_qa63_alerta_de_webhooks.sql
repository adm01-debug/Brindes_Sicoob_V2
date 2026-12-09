-- QA-63: `docs/OBSERVABILITY.md` prometia "Webhook Alerts via cron job" e não
-- existe cron nenhum consumindo `get_webhook_delivery_summary`. A função existe
-- em produção desde a outbox de aprovação; o que faltava era alguém perguntar.
--
-- O alerta usa o mesmo canal de incidentes das conexões
-- (`workspace_notifications` + dedupe por `incident_key`) e só dispara acima de
-- um piso de amostra, para que um único erro isolado não vire ruído.

CREATE OR REPLACE FUNCTION public.check_webhook_delivery_health()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_source text;
  v_total bigint;
  v_failures bigint;
  v_rate numeric;
  v_abertos jsonb := '[]'::jsonb;
  v_janela interval := interval '15 minutes';
  v_minimo_amostra bigint := 10;
BEGIN
  FOR v_source, v_total, v_failures IN
    SELECT s.source, COALESCE(sum(s.total), 0), COALESCE(sum(s.failures), 0)
      FROM public.get_webhook_delivery_summary(15) AS s
     GROUP BY s.source
    HAVING COALESCE(sum(s.total), 0) >= v_minimo_amostra
  LOOP
    CONTINUE WHEN v_total = 0;
    v_rate := round((v_failures::numeric * 100) / v_total, 2);
    CONTINUE WHEN v_failures = 0 OR v_rate < 20;

    v_abertos := v_abertos || jsonb_build_object(
      'source', v_source, 'total', v_total, 'failures', v_failures, 'rate', v_rate
    );

    IF EXISTS (
      SELECT 1 FROM public.workspace_notifications n
       WHERE n.metadata ->> 'incident_key' = 'webhook_delivery_failing:' || v_source
         AND n.created_at > now() - v_janela
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.workspace_notifications (user_id, title, message, type, category, action_url, metadata)
    SELECT ur.user_id,
           'Falhas na entrega de webhooks',
           format('%s: %s de %s entregas falharam nos últimos 15 minutos (%s%%).',
                  v_source, v_failures, v_total, v_rate),
           'error',
           'integrations',
           '/admin/auditoria',
           jsonb_build_object(
             'incident_key', 'webhook_delivery_failing:' || v_source,
             'source', v_source,
             'failures', v_failures,
             'total', v_total,
             'rate', v_rate
           )
      FROM public.user_roles ur
     WHERE ur.role::text = 'admin';
  END LOOP;

  RETURN jsonb_build_object('janela', v_janela, 'fontes_com_falha', v_abertos);
END;
$function$;

REVOKE ALL ON FUNCTION public.check_webhook_delivery_health() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_webhook_delivery_health() TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('sicoob-webhook-health')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sicoob-webhook-health');
    PERFORM cron.schedule(
      'sicoob-webhook-health',
      '*/15 * * * *',
      $cron$SELECT public.check_webhook_delivery_health();$cron$
    );
  ELSE
    RAISE WARNING 'pg_cron ausente: aviso de webhooks não agendado.';
  END IF;
END $$;
