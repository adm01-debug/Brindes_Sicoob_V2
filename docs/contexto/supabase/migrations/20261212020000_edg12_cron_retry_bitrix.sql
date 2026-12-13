-- EDG-12 (despacho): agenda o cron que dispara o reenvio automatico de
-- orcamentos com sync Bitrix falhado.
--
-- Mesmo padrao de dispatch_bitrix_sync_full (20261207240000) e
-- dispatch_sicoob_price_watchers (20261201220000): SECURITY DEFINER, URL e
-- segredo interno lidos do Vault a cada execucao (reaproveita os segredos
-- 'sicoob_project_url' e 'sicoob_internal_function_secret' ja provisionados
-- para o EDG-10 -- nenhum segredo novo), WARNING sem quebra quando o Vault
-- nao esta provisionado, net.http_post assincrono.
--
-- So dispara a chamada HTTP quando ha pelo menos 1 orcamento vencido
-- (list_quotes_due_for_bitrix_retry via contagem direta), para nao acordar a
-- Edge Function a cada 10 minutos sem necessidade.

CREATE OR REPLACE FUNCTION public.dispatch_quote_bitrix_retry()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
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
$function$;

REVOKE ALL ON FUNCTION public.dispatch_quote_bitrix_retry() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_quote_bitrix_retry() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_quote_bitrix_retry() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_quote_bitrix_retry() TO service_role;

COMMENT ON FUNCTION public.dispatch_quote_bitrix_retry() IS
'EDG-12: enfileira o reenvio automatico (retry-quote-bitrix-sync) dos orcamentos com bitrix_sync_status=failed e next_retry_at vencido. Le URL e segredo do Vault a cada execucao.';

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-quote-bitrix-retry';
END
$desagenda$;

-- A cada 10 minutos: backoff minimo e de 2 min (1a tentativa), entao 10 min
-- de granularidade nao atrasa visivelmente o reenvio nem sobrecarrega o n8n.
SELECT cron.schedule(
  'sicoob-quote-bitrix-retry',
  '*/10 * * * *',
  $cron$SELECT public.dispatch_quote_bitrix_retry();$cron$
);
