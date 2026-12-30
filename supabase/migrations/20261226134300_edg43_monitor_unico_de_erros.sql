-- EDG-43: um unico monitor de erros, em SQL, que roda, grava o resultado e avisa.
--
-- Medido em producao (cfmzkthhgliqelozlmwu, somente leitura, 26/12/2026):
--   * `sicoob-error-monitor` esta agendado com `active = false` e o alvo, a edge
--     `error-monitor`, nao esta publicada (EDG-55, teto de funcoes do plano);
--   * `qa-block-monitor` tambem nao esta publicada: `qa_block_monitor_runs` tem
--     0 linhas e o botao "Verificar agora" de /admin/telemetria nao funciona;
--   * `query_telemetry` so recebe consulta lenta, com erro, com retry ou de cache
--     (`_shared/external-db-telemetry.ts`), e 2005 das 2017 janelas de 10 minutos
--     dos ultimos 14 dias nao tem linha nenhuma. Por isso a regra
--     "TELEMETRY_OFFLINE" das edges nao foi portada: ela acusaria quase sempre;
--   * a regra "RLS_VIOLATION" das edges tambem nao: nada grava
--     `query_telemetry.is_rls_violation` (0 linhas, nenhuma funcao cita a coluna),
--     entao so um INSERT forjado a acionaria. Negacao de RLS tem monitor proprio,
--     que nao muda aqui: o cron `sicoob-rls-denial-health` (20261216230000) roda
--     `check_rls_denials()` a cada 15 min sobre `rls_denial_log`;
--   * `authenticated` podia inserir em `query_telemetry` com `created_at` livre e
--     forjar o alerta. Nenhum cliente insere direto (os gravadores sao o
--     service_role em `external-db-telemetry.ts` e a funcao SECURITY DEFINER
--     `record_platform_failure`), entao o INSERT do cliente e revogado.
--
-- O trabalho passa para dentro do banco (mesmo padrao de
-- `check_cron_jobs_failing`): nao publica funcao nova, e falha do job aparece em
-- `cron.job_run_details` em vez de sumir atras de um `net.http_post`.
-- Reusa `qa_block_monitor_runs` (20261209110000) como historico; nenhuma tabela
-- nem policy nova.
--
-- Down: docs/db/reversoes/20261226134300_edg43_monitor_unico_de_erros_down.sql

CREATE OR REPLACE FUNCTION public.record_error_monitor_run(
  p_trigger text,
  p_triggered_by uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_janela constant interval := interval '5 minutes';
  v_limite_erros constant bigint := 10;
  v_erros bigint;
  v_avisar boolean := false;
  v_blocos jsonb := '[]'::jsonb;
  v_avisados integer := 0;
  v_run_id uuid;
  v_ran_at timestamptz;
BEGIN
  -- Limite superior: linha datada no futuro nao pode contar em toda execucao.
  SELECT count(*)
    INTO v_erros
    FROM public.query_telemetry q
   WHERE q.severity = 'error'
     AND q.created_at > now() - v_janela
     AND q.created_at <= now();

  IF v_erros >= v_limite_erros THEN
    -- Aviso so no cron (quem clicou em "Verificar agora" ja ve o resultado) e no
    -- maximo um por hora enquanto o pico durar. A trava le o historico, que so o
    -- servidor grava: `workspace_notifications` aceita INSERT do proprio usuario.
    v_avisar := p_trigger = 'cron' AND NOT EXISTS (
      SELECT 1 FROM public.qa_block_monitor_runs h
       WHERE h.ran_at > now() - interval '1 hour'
         AND h.blocks @> '[{"type": "ERROR_SPIKE", "notified": true}]'::jsonb
    );

    v_blocos := jsonb_build_array(jsonb_build_object(
      'type', 'ERROR_SPIKE',
      'count', v_erros,
      'message', format('%s erros de consulta nos últimos 5 min (limite %s)', v_erros, v_limite_erros),
      'notified', v_avisar
    ));
  END IF;

  INSERT INTO public.qa_block_monitor_runs AS r (trigger, triggered_by, blocks, blocks_count)
  VALUES (p_trigger, p_triggered_by, v_blocos, jsonb_array_length(v_blocos))
  RETURNING r.id, r.ran_at INTO v_run_id, v_ran_at;

  -- Regra do dono: nada e apagado. A tabela de execucoes do monitor cresce com
  -- uma linha por rodada (a cada 15 min) e e a trilha de auditoria do alerta;
  -- expurgo, se algum dia houver, sera decisao explicita e separada.

  IF v_avisar THEN
    -- Texto so com a contagem, nunca dado de cliente. O link vai apenas para
    -- quem e dev: /admin/telemetria e rota restrita a esse papel.
    INSERT INTO public.workspace_notifications
      (user_id, title, message, type, category, action_url, metadata)
    SELECT
      ur.user_id,
      'Pico de erros de consulta',
      format('Erros de consulta: %s ocorrência(s) nos últimos 5 minutos.', v_erros),
      'error',
      'system',
      CASE WHEN bool_or(ur.role::text = 'dev') THEN '/admin/telemetria' END,
      jsonb_build_object(
        'incident_key', 'error_monitor:ERROR_SPIKE',
        'source', 'sicoob-error-monitor',
        'count', v_erros,
        'run_id', v_run_id
      )
    FROM public.user_roles ur
    WHERE ur.role::text IN ('admin', 'dev')
    GROUP BY ur.user_id;

    GET DIAGNOSTICS v_avisados = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'run_id', v_run_id,
    'ran_at', v_ran_at,
    'trigger', p_trigger,
    'blocks', v_blocos,
    'notified', v_avisados
  );
END
$function$;

REVOKE ALL ON FUNCTION public.record_error_monitor_run(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_error_monitor_run(text, uuid) TO service_role;

COMMENT ON FUNCTION public.record_error_monitor_run(text, uuid) IS
'EDG-43: mede query_telemetry (5 min), grava em qa_block_monitor_runs e, no cron, avisa admin e dev. Uso interno: cron sicoob-error-monitor e run_error_monitor_now().';

-- Botao "Verificar agora": mesma medicao, so para dev, sem notificar.
CREATE OR REPLACE FUNCTION public.run_error_monitor_now()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF public.is_dev(auth.uid()) IS NOT TRUE THEN
    RAISE EXCEPTION 'apenas o papel dev pode disparar a verificacao' USING ERRCODE = '42501';
  END IF;

  RETURN public.record_error_monitor_run('manual', auth.uid());
END
$function$;

REVOKE ALL ON FUNCTION public.run_error_monitor_now() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_error_monitor_now() TO authenticated, service_role;

COMMENT ON FUNCTION public.run_error_monitor_now() IS
'EDG-43: verificacao manual do monitor de erros (botao em /admin/telemetria). Exige is_dev().';

-- Fecha a forja do alerta: o cliente nao grava telemetria de consulta direto.
DROP POLICY IF EXISTS "Authenticated users can insert own telemetry" ON public.query_telemetry;
REVOKE INSERT ON public.query_telemetry FROM anon, authenticated;

-- O mesmo job deixa de chamar a edge nao publicada. `cron.schedule` sobre nome
-- existente preserva `active = false`, por isso desagenda antes.
DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-error-monitor';
END
$desagenda$;

SELECT cron.schedule(
  'sicoob-error-monitor',
  '4-59/5 * * * *',
  $cron$SELECT public.record_error_monitor_run('cron', NULL);$cron$
);

DO $assert$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job
     WHERE jobname = 'sicoob-error-monitor'
       AND active
       AND command LIKE '%record_error_monitor_run%'
  ) THEN
    RAISE EXCEPTION 'o monitor de erros nao ficou agendado e ativo';
  END IF;

  IF has_function_privilege('anon', 'public.record_error_monitor_run(text, uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.record_error_monitor_run(text, uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.run_error_monitor_now()', 'EXECUTE') THEN
    RAISE EXCEPTION 'monitor de erros executavel por quem nao devia';
  END IF;

  IF has_table_privilege('anon', 'public.query_telemetry', 'INSERT')
     OR has_table_privilege('authenticated', 'public.query_telemetry', 'INSERT') THEN
    RAISE EXCEPTION 'cliente ainda insere direto em query_telemetry';
  END IF;
END
$assert$;
