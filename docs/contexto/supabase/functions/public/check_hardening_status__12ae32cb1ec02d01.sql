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
$function$
