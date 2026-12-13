CREATE OR REPLACE FUNCTION public.dispatch_quote_bitrix_retry()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'vault', 'net'
AS $function$
DECLARE
  v_project_url text;
  v_internal_secret text;
  v_due_count integer;
BEGIN
  SELECT count(*) INTO v_due_count
  FROM public.quotes AS quote
  WHERE quote.bitrix_sync_status = 'failed'
    AND quote.bitrix_sync_next_retry_at IS NOT NULL
    AND quote.bitrix_sync_next_retry_at <= now()
    AND quote.deleted_at IS NULL;

  IF v_due_count = 0 THEN
    RETURN 0;
  END IF;

  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT decrypted_secret INTO v_internal_secret
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_internal_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Reenvio automatico de orcamentos ao Bitrix nao configurado no Vault';
    RETURN 0;
  END IF;

  PERFORM net.http_post(
    url := v_project_url || '/functions/v1/retry-quote-bitrix-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sicoob-internal-secret', v_internal_secret
    ),
    body := jsonb_build_object('trigger', 'cron'),
    timeout_milliseconds := 120000
  );

  RETURN v_due_count;
END
$function$
