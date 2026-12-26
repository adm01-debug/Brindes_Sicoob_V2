CREATE OR REPLACE FUNCTION public.dispatch_inbound_webhook_processor()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'vault', 'net'
AS $function$
DECLARE
  v_project_url text;
  v_processor_secret text;
  v_request_id bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT decrypted_secret INTO v_processor_secret
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_processor_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Processador de webhooks de entrada sem sicoob_project_url/sicoob_internal_function_secret no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/inbound-webhook-processor',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_processor_secret,
      'x-sicoob-internal-secret', v_processor_secret
    ),
    body := '{"action":"process","origem":"cron-edg17"}'::jsonb,
    timeout_milliseconds := 40000
  ) INTO v_request_id;

  INSERT INTO public.cron_dispatch_runs (dispatcher, target, request_id)
  VALUES ('dispatch_inbound_webhook_processor', 'inbound-webhook-processor', v_request_id);

  RETURN v_request_id;
END;
$function$
