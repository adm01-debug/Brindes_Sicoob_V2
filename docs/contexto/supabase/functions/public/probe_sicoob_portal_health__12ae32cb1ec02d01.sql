CREATE OR REPLACE FUNCTION public.probe_sicoob_portal_health()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'vault', 'net'
AS $function$
DECLARE
  v_project_url text;
  v_request_id bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$' THEN
    RAISE WARNING 'Monitor de disponibilidade nao configurado no Vault';
    RETURN 0;
  END IF;

  SELECT net.http_get(
    url := v_project_url || '/functions/v1/health-check',
    timeout_milliseconds := 10000
  ) INTO v_request_id;

  INSERT INTO public.health_probe_runs (target, ok, error_message)
  VALUES ('health-check', false, 'pendente:request_id=' || v_request_id::text);

  RETURN 1;
END
$function$
