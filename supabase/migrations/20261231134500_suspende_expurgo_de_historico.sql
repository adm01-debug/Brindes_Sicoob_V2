-- Suspende as rotinas que apagam historico. Regra do dono: guardar tudo.
--
-- Nada e apagado aqui: os agendamentos ficam no banco com active = false e as
-- funcoes de limpeza continuam existindo. Religar = supabase/volta/20261231134500_suspende_expurgo_de_historico.volta.sql
--
-- Continuam ligadas de proposito, por serem dado temporario ou batimento tecnico:
-- cleanup-rate-limits (so os contadores), cleanup-expired-step-up,
-- limpar-pre-login-ip-checks, expurgo-cache-insights-ia, prune-cron-job-run-details
-- e a janela de 30 dias dos monitores de disparo e disponibilidade.
-- cleanup-expired-public-comparisons nao apaga: so encerra o link vencido.

-- 1. Agendamentos.
DO $agenda$
DECLARE
  v_jobs constant text[] := ARRAY[
    'cleanup-security-logs',
    'cleanup-webhook-logs',
    'cleanup-old-notifications',
    'cleanup-notifications',
    'workspace-notification-alert-retention',
    'cleanup-expired-collection-trash',
    'cleanup-expired-favorite-trash',
    'cleanup-discount-test-data'
  ];
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RETURN;
  END IF;

  PERFORM cron.alter_job(job_id := jobid, active := false)
  FROM cron.job
  WHERE jobname = ANY (v_jobs);

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = ANY (v_jobs) AND active IS DISTINCT FROM false) THEN
    RAISE EXCEPTION 'Agendamento nao ficou com active = false; migration cancelada.';
  END IF;
END
$agenda$;

-- 2. A limpeza horaria de contadores tambem apagava o log de deteccao de robo.
CREATE OR REPLACE FUNCTION public.cleanup_rate_limits()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM public.request_rate_limits
  WHERE updated_at < now() - INTERVAL '24 hours'
    AND (blocked_until IS NULL OR blocked_until < now());
END;
$function$;

-- 3. A limpeza de notificacoes lidas tem mais de um chamador alem do agendamento
--    acima: as funcoes process-queue e cleanup-notifications, que a 20261218240000
--    (ainda pendente) agenda. Sem apagar aqui, nenhum caminho apaga, seja qual for a
--    ordem de aplicacao. Assinatura, retorno e permissoes seguem os mesmos.
CREATE OR REPLACE FUNCTION public.cleanup_old_notifications()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN;
END;
$function$;

-- 4. O gatilho guardava so os 200 ultimos testes de cada conexao.
ALTER TABLE public.connection_test_history DISABLE TRIGGER trg_trim_connection_test_history;

-- 5. O vigia tratava a limpeza parada como regressao e avisaria todo dia. Agora o
--    alerta e o inverso: rotina que apaga a trilha estar ligada. O restante das duas
--    funcoes e identico a 20261213060000 e a 20261207370000.
CREATE OR REPLACE FUNCTION public.snapshot_hardening_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  _private_buckets int;
  _realtime_publicadas int;
  _realtime_desprotegidas text[];
  _pg_trgm_in_extensions boolean;
  _cleanup_job_active boolean;
  _mfa_enforced boolean;
  _failures text[] := ARRAY[]::text[];
  _score int := 0;
  _max int := 5;
  _details jsonb;
  _snapshot_id uuid;
BEGIN
  SELECT count(*) INTO _private_buckets
  FROM storage.buckets
  WHERE id IN ('personalization-images','product-videos','supplier-logos','component-media')
    AND public = false;
  IF _private_buckets = 4 THEN _score := _score + 1;
  ELSE _failures := _failures || format('Buckets privados: %s/4', _private_buckets); END IF;

  SELECT
    count(*),
    coalesce(
      array_agg(c.relname ORDER BY c.relname) FILTER (
        WHERE NOT c.relrowsecurity
           OR NOT EXISTS (
                SELECT 1 FROM pg_policy pol
                WHERE pol.polrelid = c.oid
                  AND pol.polcmd IN ('r','*')
                  AND (
                    pol.polroles = '{0}'::oid[]
                    OR EXISTS (
                      SELECT 1 FROM unnest(pol.polroles) pr
                      JOIN pg_roles rl ON rl.oid = pr
                      WHERE rl.rolname IN ('authenticated','service_role')
                    )
                  )
              )
      ),
      ARRAY[]::text[]
    )
  INTO _realtime_publicadas, _realtime_desprotegidas
  FROM pg_publication_tables pt
  JOIN pg_class c ON c.relname = pt.tablename
  JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = pt.schemaname
  WHERE pt.pubname = 'supabase_realtime'
    AND pt.schemaname = 'public';
  IF coalesce(array_length(_realtime_desprotegidas, 1), 0) = 0 THEN _score := _score + 1;
  ELSE _failures := _failures || format('Tabelas em realtime sem RLS/policy de leitura: %s', array_to_string(_realtime_desprotegidas, ', ')); END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'pg_trgm' AND n.nspname = 'extensions'
  ) INTO _pg_trgm_in_extensions;
  IF _pg_trgm_in_extensions THEN _score := _score + 1;
  ELSE _failures := array_append(_failures, 'pg_trgm fora do schema extensions'); END IF;

  SELECT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'cleanup-security-logs' AND active = true
  ) INTO _cleanup_job_active;
  IF NOT _cleanup_job_active THEN _score := _score + 1;
  ELSE _failures := array_append(_failures, 'Rotina cleanup-security-logs ativa: apaga a trilha de auditoria'); END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.mfa_factors factor
    JOIN public.user_roles role ON role.user_id = factor.user_id
    WHERE factor.status = 'verified'
      AND role.role IN ('admin', 'dev')
  ) INTO _mfa_enforced;
  IF _mfa_enforced THEN _score := _score + 1;
  ELSE _failures := array_append(_failures, 'Nenhum fator MFA verificado em admin/dev'); END IF;

  _details := jsonb_build_object(
    'private_buckets_count', _private_buckets,
    'realtime_published_count', _realtime_publicadas,
    'realtime_unprotected_tables', to_jsonb(_realtime_desprotegidas),
    'sensitive_realtime_count', coalesce(array_length(_realtime_desprotegidas, 1), 0),
    'pg_trgm_in_extensions', _pg_trgm_in_extensions,
    'cleanup_job_active', _cleanup_job_active,
    'mfa_enforced_in_app', _mfa_enforced
  );

  INSERT INTO public.hardening_health_snapshots (score, max_score, failures, details)
  VALUES (_score, _max, _failures, _details)
  RETURNING id INTO _snapshot_id;

  RETURN jsonb_build_object('ok', true, 'snapshot_id', _snapshot_id, 'score', _score, 'max', _max);
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_hardening_regression()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  mfa_enforced boolean;
  private_buckets integer;
  unsafe_realtime integer;
  pg_trgm_in_extensions boolean;
  cleanup_job_active boolean;
  failures text[] := ARRAY[]::text[];
  score integer := 0;
  max_score constant integer := 5;
  admin_record record;
  notified integer := 0;
  message_text text;
  realtime_tables constant text[] := ARRAY[
    'custom_kits',
    'device_login_notifications',
    'discount_approval_requests',
    'kit_comments',
    'login_attempts',
    'notifications',
    'orders',
    'product_views',
    'quotes',
    'search_analytics',
    'sicoob_orders'
  ];
BEGIN
  SELECT count(*) INTO private_buckets
  FROM storage.buckets
  WHERE id IN ('personalization-images', 'product-videos', 'supplier-logos', 'component-media')
    AND public = false;
  IF private_buckets = 4 THEN
    score := score + 1;
  ELSE
    failures := failures || format('Buckets privados: %s/4', private_buckets);
  END IF;

  SELECT count(*) INTO unsafe_realtime
  FROM unnest(realtime_tables) AS target_table(tablename)
  LEFT JOIN pg_catalog.pg_publication_tables publication_table
    ON publication_table.pubname = 'supabase_realtime'
   AND publication_table.schemaname = 'public'
   AND publication_table.tablename = target_table.tablename
  LEFT JOIN pg_catalog.pg_namespace table_namespace
    ON table_namespace.nspname = 'public'
  LEFT JOIN pg_catalog.pg_class table_class
    ON table_class.relnamespace = table_namespace.oid
   AND table_class.relname = target_table.tablename
   AND table_class.relkind IN ('r', 'p')
  WHERE publication_table.tablename IS NULL
    OR table_class.oid IS NULL
    OR (
      NOT table_class.relrowsecurity
      OR NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_policy policy
        WHERE policy.polrelid = table_class.oid
          AND policy.polcmd IN ('r', '*')
          AND policy.polroles && ARRAY[
            'authenticated'::regrole::oid,
            0::oid
          ]
      )
    );
  IF unsafe_realtime = 0 THEN
    score := score + 1;
  ELSE
    failures := failures || format('Tabelas realtime sem isolamento: %s', unsafe_realtime);
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_extension extension
    JOIN pg_catalog.pg_namespace namespace ON namespace.oid = extension.extnamespace
    WHERE extension.extname = 'pg_trgm'
      AND namespace.nspname = 'extensions'
  ) INTO pg_trgm_in_extensions;
  IF pg_trgm_in_extensions THEN
    score := score + 1;
  ELSE
    failures := failures || ARRAY['pg_trgm fora do schema extensions'];
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM cron.job
    WHERE jobname = 'cleanup-security-logs'
      AND active
  ) INTO cleanup_job_active;
  IF NOT cleanup_job_active THEN
    score := score + 1;
  ELSE
    failures := failures || ARRAY['Rotina cleanup-security-logs ativa: apaga a trilha de auditoria'];
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.mfa_factors factor
    JOIN public.user_roles role ON role.user_id = factor.user_id
    WHERE factor.status = 'verified'
      AND role.role IN ('admin', 'dev')
  ) INTO mfa_enforced;
  IF mfa_enforced THEN
    score := score + 1;
  ELSE
    failures := failures || ARRAY['Nenhum fator MFA verificado em admin/dev'];
  END IF;

  IF score >= max_score THEN
    RETURN jsonb_build_object(
      'ok', true,
      'score', score,
      'max', max_score,
      'notified', 0
    );
  END IF;

  message_text := format(
    'Saúde do hardening caiu para %s/%s. Falhas: %s. Acesse /admin/seguranca-acesso.',
    score,
    max_score,
    array_to_string(failures, '; ')
  );

  FOR admin_record IN
    SELECT user_id
    FROM public.user_roles
    WHERE role = 'admin'
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM public.workspace_notifications
      WHERE user_id = admin_record.user_id
        AND category = 'security'
        AND title = '⚠️ Regressão de hardening detectada'
        AND created_at > now() - interval '20 hours'
    ) THEN
      INSERT INTO public.workspace_notifications (
        user_id,
        title,
        message,
        type,
        category,
        action_url,
        metadata
      ) VALUES (
        admin_record.user_id,
        '⚠️ Regressão de hardening detectada',
        message_text,
        'warning',
        'security',
        '/admin/seguranca-acesso',
        jsonb_build_object('score', score, 'max', max_score, 'failures', failures)
      );
      notified := notified + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'ok', false,
    'score', score,
    'max', max_score,
    'failures', failures,
    'notified', notified
  );
END;
$function$;
