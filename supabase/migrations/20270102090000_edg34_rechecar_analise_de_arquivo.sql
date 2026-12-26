-- EDG-34 (parte 2): rechecar a análise de arquivo enviado ao VirusTotal.
--
-- A submissão pela metade deixava o `analysis_id` sem destino: o arquivo ia para
-- o bucket `verified` marcado como `analise_pendente` e ninguém consultava o
-- resultado. Um arquivo malicioso enviado como peça nova entrava e ficava.
--
-- Este índice dá ao worker `recheck-file-scans` o que ele varre: uploads cuja
-- análise ainda não concluiu (o worker também não deixa a marca passar de 24 h,
-- porque o VirusTotal expira a análise).

CREATE INDEX IF NOT EXISTS idx_file_scan_logs_analise_pendente
  ON public.file_scan_logs (created_at)
  WHERE scan_result ->> 'analise_pendente' = 'true';

COMMENT ON INDEX public.idx_file_scan_logs_analise_pendente IS
  'EDG-34: fila de rechecagem — uploads cuja análise no VirusTotal ainda não foi concluída.';
-- Cron: a análise do VirusTotal costuma concluir em minutos; 15 min é rápido o
-- bastante para tirar o arquivo suspeito do ar e barato o bastante para não
-- queimar a cota pública da API (4 requisições/minuto).
CREATE OR REPLACE FUNCTION public.dispatch_recheck_file_scans()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault, net
AS $function$
DECLARE
  v_project_url text;
  v_secret      text;
  v_request_id  bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Rechecagem de arquivos sem sicoob_project_url/sicoob_internal_function_secret no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/recheck-file-scans',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret,
      'x-sicoob-internal-secret', v_secret
    ),
    body := '{"action":"recheck","origem":"cron-edg34"}'::jsonb,
    timeout_milliseconds := 40000
  ) INTO v_request_id;

  RETURN v_request_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.dispatch_recheck_file_scans() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_recheck_file_scans() TO service_role;

DO $block$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'recheck-file-scans';
END;
$block$;

SELECT cron.schedule(
  'recheck-file-scans',
  '*/15 * * * *',
  $cron$SELECT public.dispatch_recheck_file_scans();$cron$
);