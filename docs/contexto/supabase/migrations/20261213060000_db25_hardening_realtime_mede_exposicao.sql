-- DB-25 (parte 2) - o card de hardening media o sinal errado.
--
-- Antes: `realtime_isolation_ok` = "nenhuma tabela sensivel esta em supabase_realtime",
-- contando discount_approval_requests, kit_variants e kit_comments. A migration
-- 20261118130100_enable_scoped_business_realtime.sql tornou a publicacao seletiva e
-- publicou essas tabelas de proposito (aprovacao de desconto ao vivo, comentarios de
-- kit, variantes de kit). Resultado medido em producao: `realtime_isolation_ok = false`
-- e o card exibia "3 tabela(s) sensivel(is) ainda expostas" para tabelas que estao
-- corretamente protegidas por RLS + policy de leitura. Indicador travado em vermelho
-- para sempre nao avisa nada - e quem olha o painel aprende a ignorar o vermelho.
--
-- Depois: o sinal medido e o risco real de exposicao - tabela publicada em
-- supabase_realtime SEM RLS ou SEM policy de leitura (cmd r ou ALL). Publicar tabela
-- protegida e correto; publicar tabela sem policy e o incidente. Medido em producao
-- hoje: 11 tabelas publicadas, todas com relrowsecurity=true e ao menos 1 policy SELECT.

CREATE OR REPLACE FUNCTION public.check_hardening_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  _is_admin boolean;
  _private_buckets int;
  _realtime_publicadas int;
  _realtime_desprotegidas text[];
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

  SELECT EXISTS (
    SELECT 1 FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'pg_trgm' AND n.nspname = 'extensions'
  ) INTO _pg_trgm_in_extensions;

  SELECT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'cleanup-security-logs' AND active = true
  ) INTO _cleanup_job_active;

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
    'realtime_published_count', _realtime_publicadas,
    'realtime_unprotected_tables', to_jsonb(_realtime_desprotegidas),
    'sensitive_realtime_count', coalesce(array_length(_realtime_desprotegidas, 1), 0),
    'realtime_isolation_ok', coalesce(array_length(_realtime_desprotegidas, 1), 0) = 0,
    'pg_trgm_in_extensions', _pg_trgm_in_extensions,
    'cleanup_job_active', _cleanup_job_active,
    'mfa_enforced_in_app', _mfa_enforced,
    'checked_at', now()
  );
END;
$function$;

COMMENT ON FUNCTION public.check_hardening_status() IS
  'DB-25: realtime_isolation_ok mede tabelas publicadas em supabase_realtime sem RLS ou sem policy de leitura (risco real), nao a presenca de tabelas sensiveis publicadas de proposito.';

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
  IF _cleanup_job_active THEN _score := _score + 1;
  ELSE _failures := array_append(_failures, 'Job cleanup-security-logs inativo'); END IF;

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

COMMENT ON FUNCTION public.snapshot_hardening_status() IS
  'DB-25: o check de realtime falha apenas quando ha tabela publicada em supabase_realtime sem RLS ou sem policy de leitura.';
