-- VAR-102: as edges de vigilância, fila e relatórios agendados existem desde
-- as ondas de 2026-11/12, mas nenhuma delas tinha `cron.schedule`: rodavam só
-- se alguém as invocasse à mão. Resultado: queda de preço em favoritos/coleções
-- nunca notificava, `price_history` nunca era alimentado pelo catálogo externo
-- e a fila de `scheduled_notifications` acumulava sem drenar.
--
-- As demais citadas em VAR-102 (send-digest, quote-followup-reminders,
-- monthly-health-report, ownership-audit, send-notification) já têm cron em
-- 20261207170000, 20261202013000, 20261207360000 e 20261129120000.
--
-- Segredo: usa `sicoob_internal_function_secret` do Vault, o mesmo das demais
-- chamadas internas (20261212030000). Sem ele a edge responde 401 e o cron
-- apenas registra WARNING — não quebra.

CREATE OR REPLACE FUNCTION public.dispatch_internal_edge(p_func text, p_body jsonb)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault, net
AS $fn$
DECLARE
  v_project_url text;
  v_secret      text;
  v_request_id  bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC LIMIT 1;

  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'VAR-102: sem sicoob_project_url/sicoob_internal_function_secret no Vault; % nao disparada', p_func;
    RETURN NULL;
  END IF;

  IF p_func !~ '^[a-z0-9-]+$' THEN
    RAISE EXCEPTION 'VAR-102: nome de funcao invalido: %', p_func;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/' || p_func,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret,
      'x-sicoob-internal-secret', v_secret
    ),
    body := COALESCE(p_body, '{}'::jsonb),
    timeout_milliseconds := 40000
  ) INTO v_request_id;

  RETURN v_request_id;
END;
$fn$;

REVOKE ALL ON FUNCTION public.dispatch_internal_edge(text, jsonb) FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.dispatch_internal_edge(text, jsonb) IS
'VAR-102: dispara uma edge interna autenticada com o segredo do Vault. Usada pelos crons de watchers e filas.';

-- Wrappers nomeados: um por edge, para o cron ficar legivel no cron.job.
CREATE OR REPLACE FUNCTION public.run_collections_watcher()
RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.dispatch_internal_edge('collections-watcher', '{"origem":"cron-var102"}'::jsonb);
$fn$;

CREATE OR REPLACE FUNCTION public.run_favorites_watcher()
RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.dispatch_internal_edge('favorites-watcher', '{"origem":"cron-var102"}'::jsonb);
$fn$;

CREATE OR REPLACE FUNCTION public.run_comparison_price_watcher()
RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.dispatch_internal_edge('comparison-price-watcher', '{"origem":"cron-var102"}'::jsonb);
$fn$;

CREATE OR REPLACE FUNCTION public.run_cleanup_notifications()
RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.dispatch_internal_edge('cleanup-notifications', '{"origem":"cron-var102"}'::jsonb);
$fn$;

CREATE OR REPLACE FUNCTION public.run_process_queue()
RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.dispatch_internal_edge('process-queue', '{"origem":"cron-var102"}'::jsonb);
$fn$;

CREATE OR REPLACE FUNCTION public.run_process_scheduled_reports()
RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.dispatch_internal_edge('process-scheduled-reports', '{"action":"process","origem":"cron-var102"}'::jsonb);
$fn$;

REVOKE ALL ON FUNCTION public.run_collections_watcher() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_favorites_watcher() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_comparison_price_watcher() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_cleanup_notifications() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_process_queue() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_process_scheduled_reports() FROM PUBLIC, anon, authenticated;

-- Watchers de preco: de madrugada, em horarios distintos para nao empilhar carga
-- no catalogo externo (que tem teto de requisicoes).
SELECT cron.schedule('comparison-price-watcher', '17 4 * * *',  $$SELECT public.run_comparison_price_watcher();$$);
SELECT cron.schedule('favorites-watcher',        '37 5 * * *',  $$SELECT public.run_favorites_watcher();$$);
SELECT cron.schedule('collections-watcher',      '47 5 * * *',  $$SELECT public.run_collections_watcher();$$);

-- Expurgo de notificacoes antigas: semanal, domingo de madrugada.
SELECT cron.schedule('cleanup-notifications',    '23 3 * * 0',  $$SELECT public.run_cleanup_notifications();$$);

-- Fila de `scheduled_notifications`: a cada 5 min, e o que da a granularidade
-- do agendamento feito pelo usuario.
SELECT cron.schedule('process-queue', '*/5 * * * *', $$SELECT public.run_process_queue();$$);

-- Relatorios agendados: a cada 15 min verifica o que venceu; a propria edge
-- so processa o que esta na hora, entao a frequencia nao gera duplicidade.
SELECT cron.schedule('process-scheduled-reports', '*/15 * * * *', $$SELECT public.run_process_scheduled_reports();$$);