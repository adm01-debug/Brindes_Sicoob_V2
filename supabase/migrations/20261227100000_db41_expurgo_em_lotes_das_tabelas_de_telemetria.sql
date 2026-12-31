-- DB-41: retenção das tabelas de telemetria, em lotes.
--
-- `telemetry_events` (47,9 MB), `query_telemetry` (43,7 MB), `login_attempts`,
-- `rls_denial_log`, `bot_detection_log` e `public_token_failures` crescem desde
-- o primeiro dia: só `ai_insights_cache` e `workspace_notifications` tinham job de
-- expurgo. Sem retenção o banco cresce sem limite e cada linha antiga vira custo
-- de leitura em toda consulta que ordena por `created_at`.
--
-- Desenho:
--   * `purge_expired_rows(text, interval, integer)` apaga por faixa de `created_at`
--     em lotes, para não travar a tabela com um DELETE de milhões de linhas numa
--     transação só. Devolve quantas linhas apagou nesta chamada.
--   * O nome da tabela passa por uma allowlist fechada dentro da função — nada de
--     SQL dinâmico com nome vindo de fora. `SECURITY DEFINER` com `search_path`
--     fixo e sem EXECUTE para anon/authenticated: só o cron (postgres) chama.
--   * Um job por tabela, de madrugada, cada um com sua retenção. `login_attempts`
--     guarda 180 dias (rastro de segurança), as demais 90 dias.
--
-- O que NÃO entra aqui:
--   * `notification_logs` tem valor de suporte e é lida por tela de histórico;
--     fica para a decisão de negócio da SIC-101.
--   * `audit_logs` e as `crm_*` são trilha de auditoria e não podem ser expurgadas
--     sem parecer jurídico (SIC-101, PLA-T076).
--
-- Reversão:
--   SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname LIKE 'db41-expurgo-%';
--   DROP FUNCTION IF EXISTS public.purge_expired_rows(text, interval, integer);

CREATE OR REPLACE FUNCTION public.purge_expired_rows(
  p_tabela text,
  p_retencao interval DEFAULT interval '90 days',
  p_lote integer DEFAULT 5000
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_permitidas constant text[] := ARRAY[
    'telemetry_events',
    'query_telemetry',
    'login_attempts',
    'rls_denial_log',
    'bot_detection_log',
    'public_token_failures'
  ];
  v_total bigint := 0;
  v_linhas integer;
BEGIN
  IF p_tabela IS NULL OR NOT (p_tabela = ANY (v_permitidas)) THEN
    RAISE EXCEPTION 'Tabela fora da allowlist de expurgo: %', coalesce(p_tabela, '(nulo)')
      USING ERRCODE = '22023';
  END IF;

  IF p_retencao IS NULL OR p_retencao < interval '1 day' THEN
    RAISE EXCEPTION 'Retenção inválida: %', p_retencao USING ERRCODE = '22023';
  END IF;

  IF p_lote IS NULL OR p_lote < 1 THEN
    RAISE EXCEPTION 'Tamanho de lote inválido: %', p_lote USING ERRCODE = '22023';
  END IF;

  -- O nome já passou pela allowlist acima; ainda assim usa format() com %I.
  LOOP
    EXECUTE format(
      'DELETE FROM public.%I
        WHERE ctid IN (
          SELECT ctid FROM public.%I
           WHERE created_at < now() - $1
           LIMIT $2
        )',
      p_tabela, p_tabela
    )
    USING p_retencao, p_lote;

    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    EXIT WHEN v_linhas = 0;
    v_total := v_total + v_linhas;
  END LOOP;

  RETURN v_total;
END;
$fn$;

REVOKE ALL ON FUNCTION public.purge_expired_rows(text, interval, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.purge_expired_rows(text, interval, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_rows(text, interval, integer) TO service_role;

COMMENT ON FUNCTION public.purge_expired_rows(text, interval, integer) IS
  'DB-41: apaga em lotes as linhas de telemetria mais antigas que a retenção. Allowlist fechada de tabelas.';

-- Jobs: um por tabela, de madrugada, em horários distintos para não disputar I/O.
DO $agenda$
DECLARE
  v_item record;
BEGIN
  FOR v_item IN
    SELECT * FROM (VALUES
      ('db41-expurgo-telemetry-events',   '13 3 * * *', 'telemetry_events',    interval '90 days'),
      ('db41-expurgo-query-telemetry',    '23 3 * * *', 'query_telemetry',     interval '90 days'),
      ('db41-expurgo-rls-denial-log',     '33 3 * * *', 'rls_denial_log',      interval '90 days'),
      ('db41-expurgo-bot-detection-log',  '43 3 * * *', 'bot_detection_log',   interval '90 days'),
      ('db41-expurgo-public-token',       '53 3 * * *', 'public_token_failures', interval '90 days'),
      ('db41-expurgo-login-attempts',     '03 4 * * *', 'login_attempts',      interval '180 days')
    ) AS t(jobname, agenda, tabela, retencao)
  LOOP
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = v_item.jobname;

    PERFORM cron.schedule(
      v_item.jobname,
      v_item.agenda,
      format(
        'SELECT public.purge_expired_rows(%L, %L::interval);',
        v_item.tabela,
        v_item.retencao
      )
    );
  END LOOP;
END
$agenda$;

DO $assert$
DECLARE
  v_jobs integer;
BEGIN
  SELECT count(*) INTO v_jobs
  FROM cron.job
  WHERE jobname LIKE 'db41-expurgo-%';

  IF v_jobs <> 6 THEN
    RAISE EXCEPTION 'Esperados 6 jobs de expurgo, encontrados %', v_jobs;
  END IF;
END
$assert$;
