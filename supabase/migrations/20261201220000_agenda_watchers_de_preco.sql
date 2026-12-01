-- EDG-41 (fatia dos watchers de preco): liga os tres alertas de queda de preco.
--
-- Causa medida em producao (cfmzkthhgliqelozlmwu) em 01/12/2026:
--   * `SELECT jobname, command FROM cron.job` devolve 21 jobs e NENHUM chama
--     collections-watcher, favorites-watcher ou comparison-price-watcher;
--   * `pg_get_functiondef` de todas as funcoes public que contem
--     '/functions/v1/' devolve 9 despachantes, nenhum deles para esses tres;
--   * as tres edges respondem (ping 200), ou seja: estao publicadas e paradas.
-- Resultado: o alerta de queda de preco em favoritos, colecoes e comparacoes
-- nunca aconteceu, e `price_history` nunca recebeu ponto do catalogo externo.
-- Documentado como EDG-41 ("13 rotinas de cron sem agendamento", P1) em
-- docs/execucao/lacunas-funcionalidades-2026-10-11/07-edge-functions-integracoes.md.
--
-- Um despachante para os tres, nao tres despachantes: a janela de dedupe das
-- tres e a mesma (24h) e o assunto e o mesmo (queda de preco). Um job diario
-- mantem uma unica fonte de verdade de horario e um unico ponto de falha.
--
-- O padrao e o de `dispatch_scheduled_reports` / `dispatch_notification_queue`:
-- SECURITY DEFINER, le URL e segredo do Vault a cada execucao (nenhuma
-- credencial no texto do job), WARNING sem quebra quando o Vault nao esta
-- provisionado, e `net.http_post` assincrono (pg_net) para nao prender o worker
-- do cron.

CREATE OR REPLACE FUNCTION public.dispatch_sicoob_price_watchers()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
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
$function$;

REVOKE ALL ON FUNCTION public.dispatch_sicoob_price_watchers() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_price_watchers() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_price_watchers() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_sicoob_price_watchers() TO service_role;

COMMENT ON FUNCTION public.dispatch_sicoob_price_watchers() IS
'EDG-41: dispara comparison-price-watcher, favorites-watcher e collections-watcher; le URL e segredo do Vault a cada execucao. Retorna quantas chamadas foram enfileiradas no pg_net.';

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-price-watchers';
END
$desagenda$;

-- 05:40 UTC = 02:40 em Brasilia: fora do horario comercial, e a dedupe das
-- edges e de 24h, entao uma execucao por dia e o contrato que elas esperam.
-- Minuto 40 evita o :00, onde o cron do Supabase concentra fila.
SELECT cron.schedule(
  'sicoob-price-watchers',
  '40 5 * * *',
  $cron$SELECT public.dispatch_sicoob_price_watchers();$cron$
);

DO $assert$
DECLARE
  v_jobs integer;
BEGIN
  SELECT count(*) INTO v_jobs
  FROM cron.job
  WHERE jobname = 'sicoob-price-watchers';

  IF v_jobs <> 1 THEN
    RAISE EXCEPTION 'Job sicoob-price-watchers nao foi agendado (encontrado %)', v_jobs;
  END IF;

  IF has_function_privilege('anon', 'public.dispatch_sicoob_price_watchers()', 'EXECUTE') THEN
    RAISE EXCEPTION 'dispatch_sicoob_price_watchers executavel por anon';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace,
         aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
    WHERE n.nspname = 'public'
      AND p.proname = 'dispatch_sicoob_price_watchers'
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'dispatch_sicoob_price_watchers executavel por PUBLIC';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.dispatch_sicoob_price_watchers()', 'EXECUTE') THEN
    RAISE EXCEPTION 'dispatch_sicoob_price_watchers perdeu EXECUTE do service_role';
  END IF;
END $assert$;

-- =====================================================
-- Down (reversao)
-- =====================================================
--   SELECT cron.unschedule('sicoob-price-watchers');
--   DROP FUNCTION IF EXISTS public.dispatch_sicoob_price_watchers();
--
-- Reverter e seguro: a funcao so enfileira chamadas HTTP. Nada e apagado -- os
-- pontos ja gravados em price_history e as workspace_notifications ja criadas
-- permanecem, e voltam a crescer quando o job for reagendado.
