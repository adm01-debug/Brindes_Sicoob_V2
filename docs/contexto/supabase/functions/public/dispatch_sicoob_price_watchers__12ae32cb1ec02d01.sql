CREATE OR REPLACE FUNCTION public.dispatch_sicoob_price_watchers()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'vault', 'net'
AS $function$
DECLARE
  v_project_url text;
  v_internal_secret text;
  v_edge text;
  v_enfileiradas integer := 0;
BEGIN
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
    RAISE WARNING 'Watchers de preco nao configurados no Vault';
    RETURN 0;
  END IF;

  -- Ordem deliberada: comparison-price-watcher grava o ponto do dia em
  -- price_history antes de os outros dois compararem preco.
  FOREACH v_edge IN ARRAY ARRAY[
    'comparison-price-watcher',
    'favorites-watcher',
    'collections-watcher'
  ] LOOP
    PERFORM net.http_post(
      url := v_project_url || '/functions/v1/' || v_edge,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-sicoob-internal-secret', v_internal_secret
      ),
      body := jsonb_build_object('trigger', 'cron'),
      timeout_milliseconds := 30000
    );
    v_enfileiradas := v_enfileiradas + 1;
  END LOOP;

  RETURN v_enfileiradas;
END
$function$
