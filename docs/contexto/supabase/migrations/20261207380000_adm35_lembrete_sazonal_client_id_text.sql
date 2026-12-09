-- ADM-35 (republicacao): mesma migration 20261204231000_lembrete_sazonal_por_cron.sql, com
-- `_client_id text` em vez de `uuid`. Em producao `public.quotes.client_id` e `text`
-- (a `get_client_seasonality(text, integer)` viva ja usa text) e o corpo SQL e validado na
-- criacao: `q.client_id = _client_id` com uuid falha com 42883 `text = uuid` e derrubou o
-- APLICAR de 09/12/2026 (run 48217938146, atomico: nada foi gravado). Os chamadores
-- (`seasonal-peak-reminders` e `bi-share-dossier`) ja passam o id como string.
-- A original e imutavel, entao a versao correta e republicada aqui; a 20261204231000 sai da allowlist.

-- ADM-35: o lembrete de pico sazonal sai da tela e passa a rodar por cron.
--
-- Medido antes desta migration: a regra vivia em `useSeasonalPeakNotifications`
-- (src/hooks/bi/useSeasonalPeakNotifications.ts), disparada quando alguem abre o
-- BI daquele cliente. Consequencia: vendedor que nao abre a tela nunca e
-- avisado do pico; e a RPC que alimenta a regra, `get_client_seasonality`, filtra
-- `q.seller_id = auth.uid()` (com bypass so para admin/manager), entao o job nao
-- teria como calcular a serie do cliente para o vendedor certo.
--
-- Duas pecas:
--
--   1. `get_client_seasonality_para_lembrete(_client_id, _months)` — a MESMA
--      serie mensal de `get_client_seasonality`, sem o filtro de dono, porque o
--      chamador e o service_role do job (que ja enxerga tudo) e a distribuicao
--      para os vendedores certos acontece na edge. EXECUTE so para service_role:
--      anon/authenticated continua sem essa porta.
--
--   2. `dispatch_seasonal_peak_reminders()` — despachante no mesmo padrao de
--      `dispatch_sicoob_quote_followup` (EDG-41): SECURITY DEFINER, URL e
--      segredo lidos do Vault a cada execucao, WARNING sem quebra quando o
--      Vault nao esta provisionado, `net.http_post` assincrono. Job diario as
--      11:10 UTC (08:10 em Brasilia), antes da abertura comercial.
--
-- A edge (`seasonal-peak-reminders`) e idempotente: a categoria da notificacao
-- carrega o mes de pico, e o job nunca repete o mesmo aviso.

CREATE OR REPLACE FUNCTION public.get_client_seasonality_para_lembrete(
  _client_id text,
  _months integer DEFAULT 24
)
RETURNS TABLE (
  year integer,
  month integer,
  quotes_count integer,
  total_revenue numeric,
  avg_ticket numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  SELECT
    EXTRACT(YEAR FROM q.created_at)::integer AS year,
    EXTRACT(MONTH FROM q.created_at)::integer AS month,
    count(*)::integer AS quotes_count,
    COALESCE(sum(q.total), 0)::numeric AS total_revenue,
    COALESCE(avg(q.total), 0)::numeric AS avg_ticket
  FROM public.quotes q
  WHERE q.client_id = _client_id
    AND q.status IN ('sent', 'viewed', 'approved', 'converted', 'pending_approval')
    AND q.created_at >= now() - make_interval(months => GREATEST(1, LEAST(_months, 60)))
  GROUP BY 1, 2
  ORDER BY 1, 2
$fn$;

REVOKE ALL ON FUNCTION public.get_client_seasonality_para_lembrete(text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_client_seasonality_para_lembrete(text, integer) FROM anon;
REVOKE ALL ON FUNCTION public.get_client_seasonality_para_lembrete(text, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.get_client_seasonality_para_lembrete(text, integer) TO service_role;

COMMENT ON FUNCTION public.get_client_seasonality_para_lembrete(text, integer) IS
'ADM-35: serie mensal de orcamentos do cliente para o job de lembrete sazonal. Sem filtro de dono (o chamador e service_role); EXECUTE revogado de anon/authenticated.';

CREATE OR REPLACE FUNCTION public.dispatch_seasonal_peak_reminders()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
AS $function$
DECLARE
  v_project_url text;
  v_internal_secret text;
  v_request_id bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC LIMIT 1;

  SELECT decrypted_secret INTO v_internal_secret
  FROM vault.decrypted_secrets WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_internal_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Lembrete sazonal nao configurado no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/seasonal-peak-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sicoob-internal-secret', v_internal_secret
    ),
    body := jsonb_build_object('trigger', 'cron'),
    timeout_milliseconds := 60000
  ) INTO v_request_id;

  RETURN v_request_id;
END
$function$;

REVOKE ALL ON FUNCTION public.dispatch_seasonal_peak_reminders() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_seasonal_peak_reminders() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_seasonal_peak_reminders() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_seasonal_peak_reminders() TO service_role;

COMMENT ON FUNCTION public.dispatch_seasonal_peak_reminders() IS
'ADM-35: dispara seasonal-peak-reminders, que avisa vendedor e gestores quando um cliente da carteira entra em pico sazonal (<=7 dias).';

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-seasonal-peak-reminders';
END
$desagenda$;

SELECT cron.schedule(
  'sicoob-seasonal-peak-reminders',
  '10 11 * * *',
  $cron$SELECT public.dispatch_seasonal_peak_reminders();$cron$
);

DO $assert$
DECLARE
  v_job_ativo boolean;
BEGIN
  SELECT active INTO v_job_ativo
  FROM cron.job
  WHERE jobname = 'sicoob-seasonal-peak-reminders';

  IF v_job_ativo IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'o job de lembrete sazonal nao ficou agendado e ativo';
  END IF;

  IF has_function_privilege('anon', 'public.get_client_seasonality_para_lembrete(text, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'get_client_seasonality_para_lembrete executavel por anon';
  END IF;
  IF has_function_privilege('authenticated', 'public.get_client_seasonality_para_lembrete(text, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'get_client_seasonality_para_lembrete executavel por authenticated';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.get_client_seasonality_para_lembrete(text, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'get_client_seasonality_para_lembrete perdeu EXECUTE do service_role';
  END IF;
  IF has_function_privilege('anon', 'public.dispatch_seasonal_peak_reminders()', 'EXECUTE') THEN
    RAISE EXCEPTION 'dispatch_seasonal_peak_reminders executavel por anon';
  END IF;
END $assert$;

-- =====================================================
-- Down (reversao)
-- =====================================================
--   SELECT cron.unschedule('sicoob-seasonal-peak-reminders');
--   DROP FUNCTION IF EXISTS public.get_client_seasonality_para_lembrete(text, integer);
--   DROP FUNCTION IF EXISTS public.dispatch_seasonal_peak_reminders();
