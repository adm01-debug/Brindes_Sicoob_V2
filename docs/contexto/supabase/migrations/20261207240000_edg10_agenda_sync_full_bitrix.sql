-- EDG-10 (fatia do agendamento): o espelho local do Bitrix24 so atualiza quando
-- alguem aperta "Sincronizar agora". Medido em producao em 07/12/2026:
--   * `bitrix_sync_logs` tem 0 linhas; `bitrix_deals`/`bitrix_clients` idem;
--   * `cron.job` nao tem nenhum job chamando `/functions/v1/bitrix-sync`;
--   * `get_stored_clients`/`get_stored_deals` da edge leem justamente essas
--     tabelas, entao as telas que dependem do espelho nunca tem dado novo.
-- A edge ja existe e responde; faltava o despachante.
--
-- Mesmo padrao de `dispatch_sicoob_price_watchers` (20261201220000): SECURITY
-- DEFINER, URL e segredo lidos do Vault a cada execucao (nenhuma credencial no
-- texto do job), WARNING sem quebra quando o Vault nao esta provisionado, e
-- `net.http_post` assincrono para nao prender o worker do cron.
--
-- `bitrix-sync` exige `requireRole: 'supervisor'`; por isso a chamada interna
-- passa a aceitar tambem o segredo interno (mesmo caminho que os watchers).

CREATE OR REPLACE FUNCTION public.dispatch_bitrix_sync_full()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
AS $function$
DECLARE
  v_project_url text;
  v_internal_secret text;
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
    RAISE WARNING 'Sincronizacao completa do Bitrix24 nao configurada no Vault';
    RETURN 0;
  END IF;

  PERFORM net.http_post(
    url := v_project_url || '/functions/v1/bitrix-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sicoob-internal-secret', v_internal_secret
    ),
    body := jsonb_build_object('action', 'sync_full', 'trigger', 'cron'),
    timeout_milliseconds := 120000
  );

  RETURN 1;
END
$function$;

REVOKE ALL ON FUNCTION public.dispatch_bitrix_sync_full() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_bitrix_sync_full() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_bitrix_sync_full() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_bitrix_sync_full() TO service_role;

COMMENT ON FUNCTION public.dispatch_bitrix_sync_full() IS
'EDG-10: enfileira sync_full da edge bitrix-sync (empresas + negocios do Bitrix24 para o espelho local). Le URL e segredo do Vault a cada execucao.';

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-bitrix-sync-full';
END
$desagenda$;

-- 07:10 UTC = 04:10 em Brasilia: depois dos watchers de preco (05:40 UTC) e
-- antes do expediente, para o espelho ja estar fresco quando o comercial abrir.
SELECT cron.schedule(
  'sicoob-bitrix-sync-full',
  '10 7 * * *',
  $cron$SELECT public.dispatch_bitrix_sync_full();$cron$
);
