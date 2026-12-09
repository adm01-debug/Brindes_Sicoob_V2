CREATE OR REPLACE FUNCTION public.cleanup_workspace_notification_alerts(p_manter_por_assunto integer DEFAULT 5, p_dias integer DEFAULT 90)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_apagadas integer;
BEGIN
  IF p_manter_por_assunto < 1 THEN
    RAISE EXCEPTION 'p_manter_por_assunto tem de ser >= 1: a mais recente de cada assunto nunca e apagada'
      USING ERRCODE = '22023';
  END IF;
  IF p_dias < 1 THEN
    RAISE EXCEPTION 'p_dias tem de ser >= 1' USING ERRCODE = '22023';
  END IF;

  WITH ranked AS (
    SELECT
      w.id,
      w.created_at,
      row_number() OVER (PARTITION BY w.user_id, w.title ORDER BY w.created_at DESC) AS recencia
    FROM public.workspace_notifications w
    WHERE w.category IN ('integrations', 'access_denied', 'security')
  ),
  apagadas AS (
    DELETE FROM public.workspace_notifications w
    USING ranked r
    WHERE w.id = r.id
      AND r.recencia > 1
      AND (
        r.recencia > p_manter_por_assunto
        OR r.created_at < now() - make_interval(days => p_dias)
      )
    RETURNING w.id
  )
  SELECT count(*) INTO v_apagadas FROM apagadas;

  RETURN v_apagadas;
END
$function$
