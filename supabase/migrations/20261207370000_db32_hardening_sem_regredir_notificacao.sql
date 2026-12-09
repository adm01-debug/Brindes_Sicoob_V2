-- DB-32 (republicacao): mesmo conteudo da 20261207190000_corrigir_checks_hardening_db32.sql
-- para check_hardening_status e snapshot_hardening_status, mas com notify_hardening_regression
-- derivada do corpo VIVO (20261201125000): preserva category='security', action_url
-- '/admin/seguranca-acesso', titulo/tipo 'warning', chave de dedupe e o campo 'failures'
-- do retorno, e troca apenas o job de limpeza (cleanup-security-logs) e a medicao de MFA.
-- A 20261207190000 regride esses pontos da notificacao (medido em producao 09/12/2026) e
-- migration mesclada e imutavel, entao a versao correta e republicada aqui.

-- DB-32: os checks de hardening exigiam um job que nunca existiu
-- (`cleanup-security-logs-daily`) e somavam 1 ponto fixo de "MFA assumido true".
--
-- Efeito real medido: o painel /admin/seguranca mostrava falha permanente, o
-- cron `hardening-regression-check-daily` alertava os admins todos os dias
-- (acostumando a ignorar o alerta) e ainda assim dava ponto de MFA sem checar.
--
-- Correcao:
--   1. nome real do job (cron.job.jobname = 'cleanup-security-logs', verificado
--      em producao via get_connections_hub_operational_evidence());
--   2. MFA medido de verdade: existe ao menos um fator verificado em
--      auth.mfa_factors para admin/dev ativo. Sem fator, o check falha em vez
--      de se auto-aprovar.
--
-- Migrations sao imutaveis (gate check-migration-immutability), entao as
-- funcoes sao redefinidas aqui; o corpo anterior continua em
-- 20261201125000_remover_credenciais_do_realtime.sql:50 (notify),
-- 20260419125044_030d3b11-...sql:28 (snapshot) e
-- 20260419120255_fabedf0c-...sql:44 (check).

-- 1) check_hardening_status()
CREATE OR REPLACE FUNCTION public.check_hardening_status()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  _is_admin boolean;
  _private_buckets int;
  _sensitive_realtime int;
  _pg_trgm_in_extensions boolean;
  _cleanup_job_active boolean;
  _mfa_enforced boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'
  ) INTO _is_admin;

  IF NOT _is_admin THEN
    RAISE EXCEPTION 'Admin only';
  END IF;

  SELECT count(*) INTO _private_buckets
  FROM storage.buckets
  WHERE id IN ('personalization-images','product-videos','supplier-logos','component-media')
    AND public = false;

  SELECT count(*) INTO _sensitive_realtime
  FROM pg_publication_tables
  WHERE pubname = 'supabase_realtime'
    AND schemaname = 'public'
    AND tablename IN ('discount_approval_requests','kit_variants','kit_comments');

  SELECT EXISTS (
    SELECT 1 FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'pg_trgm' AND n.nspname = 'extensions'
  ) INTO _pg_trgm_in_extensions;

  -- Nome real do job (DB-32). O antigo 'cleanup-security-logs-daily' nunca existiu.
  SELECT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'cleanup-security-logs' AND active = true
  ) INTO _cleanup_job_active;

  -- MFA medido, nao assumido: precisa de fator verificado em admin/dev ativo.
  SELECT EXISTS (
    SELECT 1
    FROM auth.mfa_factors factor
    JOIN public.user_roles role ON role.user_id = factor.user_id
    WHERE factor.status = 'verified'
      AND role.role IN ('admin', 'dev')
  ) INTO _mfa_enforced;

  RETURN jsonb_build_object(
    'private_buckets_count', _private_buckets,
    'private_buckets_ok', _private_buckets = 4,
    'sensitive_realtime_count', _sensitive_realtime,
    'realtime_isolation_ok', _sensitive_realtime = 0,
    'pg_trgm_in_extensions', _pg_trgm_in_extensions,
    'cleanup_job_active', _cleanup_job_active,
    'mfa_enforced_in_app', _mfa_enforced,
    'checked_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_hardening_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_hardening_status() TO authenticated;

-- 2) snapshot_hardening_status()
CREATE OR REPLACE FUNCTION public.snapshot_hardening_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  _private_buckets int;
  _sensitive_realtime int;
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

  SELECT count(*) INTO _sensitive_realtime
  FROM pg_publication_tables
  WHERE pubname = 'supabase_realtime'
    AND schemaname = 'public'
    AND tablename IN ('discount_approval_requests','kit_variants','kit_comments');
  IF _sensitive_realtime = 0 THEN _score := _score + 1;
  ELSE _failures := _failures || format('Tabelas sensiveis em realtime: %s', _sensitive_realtime); END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'pg_trgm' AND n.nspname = 'extensions'
  ) INTO _pg_trgm_in_extensions;
  IF _pg_trgm_in_extensions THEN _score := _score + 1;
  ELSE _failures := _failures || 'pg_trgm fora do schema extensions'; END IF;

  SELECT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'cleanup-security-logs' AND active = true
  ) INTO _cleanup_job_active;
  IF _cleanup_job_active THEN _score := _score + 1;
  ELSE _failures := _failures || 'Job cleanup-security-logs inativo'; END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.mfa_factors factor
    JOIN public.user_roles role ON role.user_id = factor.user_id
    WHERE factor.status = 'verified'
      AND role.role IN ('admin', 'dev')
  ) INTO _mfa_enforced;
  IF _mfa_enforced THEN _score := _score + 1;
  ELSE _failures := _failures || 'Nenhum fator MFA verificado em admin/dev'; END IF;

  _details := jsonb_build_object(
    'private_buckets_count', _private_buckets,
    'sensitive_realtime_count', _sensitive_realtime,
    'pg_trgm_in_extensions', _pg_trgm_in_extensions,
    'cleanup_job_active', _cleanup_job_active,
    'mfa_enforced_in_app', _mfa_enforced
  );

  INSERT INTO public.hardening_health_snapshots (score, max_score, failures, details)
  VALUES (_score, _max, _failures, _details)
  RETURNING id INTO _snapshot_id;

  RETURN jsonb_build_object('ok', true, 'snapshot_id', _snapshot_id, 'score', _score, 'max', _max);
END;
$$;

-- 3) notify_hardening_regression() — corpo vivo + job real + MFA medido.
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
  IF cleanup_job_active THEN
    score := score + 1;
  ELSE
    failures := failures || ARRAY['Job cleanup-security-logs inativo'];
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

COMMENT ON FUNCTION public.check_hardening_status() IS
  'DB-32: usa o job real cleanup-security-logs e mede MFA verificado em admin/dev (auth.mfa_factors).';
COMMENT ON FUNCTION public.snapshot_hardening_status() IS
  'DB-32: usa o job real cleanup-security-logs e mede MFA verificado em admin/dev (auth.mfa_factors).';
COMMENT ON FUNCTION public.notify_hardening_regression() IS
  'DB-32: usa o job real cleanup-security-logs e mede MFA verificado em admin/dev (auth.mfa_factors).';
